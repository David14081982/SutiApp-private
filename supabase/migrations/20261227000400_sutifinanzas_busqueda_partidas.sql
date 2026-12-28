-- H-SUTIFINANZAS-REQUISICIONES-001 · Buscar la partida por lo que se va a comprar (orden del propietario,
-- 2026-12-27: «construye lo del historial y publícalo todo junto A + B + D»).
-- En el paso 1 el texto dice «Escribe qué vas a comprar y te decimos cuál es». Antes sólo se comparaba con el
-- nombre y la clave de la partida («hojas blancas» no encontraba nada). Ahora la partida se sugiere por:
--   A. el historial de Glide: cada concepto ya pedido en el libro «Finanzas» (hoja «Gasto por secretaría»,
--      columnas Concepto y Clave presupuestal) se carga aquí UNA vez, fuera de esta migración (el repositorio
--      es público: los datos reales no viven en él). La carga sólo lee el libro.
--   B. lo aprobado en SutiApp: cada concepto aprobado de una requisición real (no de prueba) cuenta, en vivo.
-- El navegador sólo recibe números de partida ordenados: nunca los textos de los conceptos de otras personas.
-- Sólo crea objetos nuevos: no altera tablas, funciones, triggers, políticas ni buckets existentes.
begin;
set local lock_timeout='2s';
do $guard$ begin
 if to_regclass('sutifinanzas_private.budget_items') is null or to_regprocedure('sutifinanzas_private.me()') is null then
  raise exception 'SF_HINTS_BASE_MISSING';
 end if;
 if to_regclass('sutifinanzas_private.item_hints') is not null or to_regprocedure('public.sutifinanzas_find_items(text)') is not null
  or to_regprocedure('sutifinanzas_private.norm_words(text)') is not null or to_regprocedure('sutifinanzas_private.load_glide_hints(jsonb)') is not null then
  raise exception 'SF_HINTS_ALREADY_APPLIED';
 end if;
end $guard$;

-- Palabras comparables: sin acentos ni signos, en minúsculas, sin palabras vacías y sin la «s» final
-- («Hojas Blancas» → «hoja blanca»). Igual para lo que se escribe y para lo guardado.
create function sutifinanzas_private.norm_words(p text) returns text language sql immutable parallel safe set search_path='' as $$
 select coalesce(string_agg(case when length(t)>3 and t like '%s' and t not like '%ss' then left(t,-1) else t end,' ' order by o),'')
 from regexp_split_to_table(btrim(regexp_replace(lower(translate(coalesce(p,''),
   'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑáàäâéèëêíìïîóòöôúùüûñ','AAAAEEEEIIIIOOOOUUUUNaaaaeeeeiiiioooouuuun')),'[^a-z0-9]+',' ','g')),' ') with ordinality x(t,o)
 where t<>'' and t not in('a','al','con','de','del','e','el','en','la','las','lo','los','mi','o','para','por','que','sin','u','un','una','unas','unos','y');
$$;

-- A. Historial de Glide: texto comparable del concepto → partida, con cuántas veces se pidió así.
-- Sin llave foránea a budget_items (eliminar una partida sigue siendo eliminar): al buscar sólo cuentan las
-- partidas que existen.
create table sutifinanzas_private.item_hints(
 source text not null default 'glide' check(source in('glide')),
 words text not null check(length(words) between 1 and 400),
 budget_item_id integer not null,
 uses integer not null check(uses>0),
 loaded_at timestamptz not null default now(),
 primary key(source,words,budget_item_id));
alter table sutifinanzas_private.item_hints enable row level security;
alter table sutifinanzas_private.item_hints force row level security;
revoke all on sutifinanzas_private.item_hints from public,anon,authenticated;

-- Carga (y recarga) del historial: pares [concepto, clave presupuestal]. Sólo la ejecuta el propietario de la
-- base desde el script de publicación; reemplaza lo cargado antes y relaciona cada clave con su partida actual.
create function sutifinanzas_private.load_glide_hints(p_pairs jsonb) returns jsonb language plpgsql set search_path='' as $$
declare n integer;
begin
 if jsonb_typeof(p_pairs) is distinct from 'array' then raise exception 'SF_HINTS_INVALID' using errcode='22023';end if;
 delete from sutifinanzas_private.item_hints where source='glide';
 insert into sutifinanzas_private.item_hints(source,words,budget_item_id,uses)
 select 'glide',s.w,b.id,count(*)::integer
 from (select sutifinanzas_private.norm_words(left(x->>0,300)) w,(x->>1)::integer cl from jsonb_array_elements(p_pairs) x
       where jsonb_typeof(x)='array' and coalesce(x->>1,'') ~ '^[0-9]{1,9}$') s
 join (select distinct on (clave) id,clave from sutifinanzas_private.budget_items order by clave,id) b on b.clave=s.cl
 where s.w<>'' group by s.w,b.id;
 get diagnostics n=row_count;
 return jsonb_build_object('rows',n,'pairs',jsonb_array_length(p_pairs),
  'items',(select count(distinct budget_item_id) from sutifinanzas_private.item_hints where source='glide'));
end $$;

-- Búsqueda: partidas ordenadas por cuántas veces se pidió algo parecido (A + B). Una palabra escrita coincide
-- con una guardada si es su inicio («hoj» → «hoja») o al revés («plumone» ← «plumon»). Si sólo coinciden
-- algunas de las palabras escritas, cuenta menos. Para cualquier persona que ve el módulo.
create function public.sutifinanzas_find_items(p_q text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m uuid; q text[]; n integer;
begin
 if auth.uid() is null then raise exception 'SF_AUTH_REQUIRED' using errcode='42501';end if;
 m:=sutifinanzas_private.me();
 if m is null then raise exception 'SF_ACCESS_DENIED' using errcode='42501';end if;
 select coalesce(array_agg(distinct w),'{}') into q
 from regexp_split_to_table(sutifinanzas_private.norm_words(left(coalesce(p_q,''),120)),' ') w where length(w)>=2;
 n:=cardinality(q);
 if n=0 then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'score',s.score) order by s.score desc,s.id) from (
  select b.id,round(sum(h.uses*power(h.hit::numeric/n,2)),3) score
  from (select x.budget_item_id,x.uses,
         (select count(*) from unnest(q) t where exists(select 1 from regexp_split_to_table(x.words,' ') hw
           where hw like t||'%' or (length(hw)>=4 and t like hw||'%'))) hit
        from (select i.budget_item_id,i.words,i.uses from sutifinanzas_private.item_hints i
              union all
              select r.budget_item_id,sutifinanzas_private.norm_words(c.description),1
              from sutifinanzas_private.concepts c join sutifinanzas_private.requisitions r on r.id=c.requisition_id
              where c.status='approved' and r.status='submitted' and not r.is_test and r.budget_item_id is not null) x) h
  join sutifinanzas_private.budget_items b on b.id=h.budget_item_id
  where h.hit>0 group by b.id order by 2 desc,b.id limit 8) s),'[]'::jsonb);
end $$;

revoke all on function sutifinanzas_private.norm_words(text),sutifinanzas_private.load_glide_hints(jsonb) from public,anon,authenticated;
revoke all on function public.sutifinanzas_find_items(text) from public,anon;
grant execute on function public.sutifinanzas_find_items(text) to authenticated;
commit;
