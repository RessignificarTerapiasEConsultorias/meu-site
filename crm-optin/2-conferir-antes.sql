-- SÓ LEITURA. Pode rodar em produção antes de ligar. Mostra quantas pessoas ficam em cada situação com as regras de 23/12.
with b as (select c.*, private.wa_bloqueio_nome(c.telefone_chave) is not null as bloq from public.wa_contatos c where c.conta_id = private.crm_conta_principal()),
f as (select b.id, b.optin, b.optout or 'nao-contatar-lgpd' = any (coalesce(b.etiquetas, '{}')) as saiu, b.bloq, 'pediu-para-sair' = any (coalesce(b.etiquetas, '{}')) as parou,
    exists (select 1 from public.jogo_leads j where j.contato_id = b.id) or exists (select 1 from public.site_leads s where s.contato_id = b.id)
      or exists (select 1 from public.raiox_express r where r.contato_id = b.id) or exists (select 1 from public.crm_inscricoes i where i.contato_id = b.id and i.status = 'confirmada') as explicita,
    m.id as msg, m.modelo, lower(btrim(coalesce(m.texto, ''))) ~ '^(parar|pare|sair|n[aã]o quero|agora n[aã]o|descadastr|remover)' as recusa
  from b left join lateral (select x.id, x.texto, exists (select 1 from public.wa_mensagens t where t.contato_id = b.id and t.direcao = 'saida' and t.template_nome is not null and t.criado_em < x.criado_em) as modelo
                              from public.wa_mensagens x where x.contato_id = b.id and x.direcao = 'entrada' order by x.criado_em limit 1) m on true)
select count(*) as total,
  count(*) filter (where saiu) as saiu_da_lista, count(*) filter (where bloq and not saiu) as nao_enviar,
  count(*) filter (where optin and not saiu and not bloq) as recebem_marketing_hoje,
  count(*) filter (where not saiu and not bloq and not parou and explicita) as marketing_com_aceite_explicito,
  count(*) filter (where not saiu and not bloq and not parou and not explicita and msg is not null and modelo and not recusa) as respondeu_a_um_modelo,
  count(*) filter (where not saiu and not bloq and not explicita and msg is not null and not modelo and not recusa) as so_escreveu,
  count(*) filter (where not saiu and not bloq and not explicita and recusa) as respondeu_recusando,
  count(*) filter (where not saiu and not bloq and not explicita and msg is null) as sem_rastro
from f;
