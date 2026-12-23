-- Desfaz a Fase 3 inteira. ATENÇÃO: apaga as empresas e o histórico da prospecção (exporte antes, se já estiver em uso).
-- Não mexe em contatos, conversas, convites do Raio-X nem na lista de não enviar.
begin;
drop trigger if exists zz_prospeccao_isolar on public.wa_contatos;
drop function if exists public.prospeccao_placar(), public.prospeccao_conferir(text, text, text, uuid), public.prospeccao_salvar(jsonb), public.prospeccao_abordar(uuid, text, text, text, text, date),
  public.prospeccao_anotar(uuid, text, text, text, date), public.prospeccao_descartar(uuid, text, boolean), public.prospeccao_convite(uuid), public.prospeccao_lista();
drop function if exists private.prospeccao_isolar(), private.prospeccao_cruzar(uuid, text, text, text, uuid), private.prospeccao_usadas(uuid), private.prospeccao_fone(text), private.prospeccao_exigir(), private.prospeccao_hoje(), private.prospeccao_teto();
drop table if exists public.crm_prospeccao_eventos, public.crm_prospeccao_b2b, public.crm_prospeccao_buscas;
commit;
