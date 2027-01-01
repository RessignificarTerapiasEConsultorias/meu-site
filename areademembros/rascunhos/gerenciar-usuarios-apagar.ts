    /* apagar um cadastro sem histórico. Com qualquer registro ligado à pessoa, recusa: apagar levaria os registros junto. */
    if (acao === "apagar_conferir" || acao === "apagar") {
      const id = String(corpo.perfil_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return resposta({ erro: "Pessoa não informada." }, 400);
      if (id === eu.id) return resposta({ erro: "Você não pode apagar o seu próprio acesso." }, 400);
      const { data: alvo } = await admin.from("perfis").select("id,papel").eq("id", id).maybeSingle();
      if (!alvo) return resposta({ erro: "Pessoa não encontrada." }, 404);
      if (alvo.papel === "master") return resposta({ erro: "Um acesso master não pode ser apagado por aqui." }, 400);
      const { data: vinc, error: eV } = await admin.rpc("perfil_vinculos", { p_perfil: id });
      if (eV || !Array.isArray(vinc)) return resposta({ erro: "Não foi possível conferir o histórico. Nada foi apagado." }, 500);
      if (vinc.length) {
        const nomes: Record<string, string> = { vendas: "vendas", contratos: "contratos", cobrancas: "cobranças", terapia_sessoes: "sessões", pacientes_terapeuta: "pacientes", travas_pedidos: "compras", travas_vendas: "vendas de testes", wa_contatos: "contato no CRM" };
        const partes = [...new Set(vinc.filter((v) => nomes[v.tabela]).map((v) => nomes[v.tabela] + " (" + v.n + ")"))];
        const motivo = "Este cadastro tem histórico" + (partes.length ? ": " + partes.join(", ") : " no sistema") + ". Por segurança, não pode ser apagado.";
        return acao === "apagar" ? resposta({ erro: motivo }, 409) : resposta({ ok: true, pode: false, motivo });
      }
      if (acao === "apagar_conferir") return resposta({ ok: true, pode: true });
      const { error: eD } = await admin.auth.admin.deleteUser(id);
      if (eD) return resposta({ erro: "Não foi possível apagar." }, 500);
      return resposta({ ok: true });
    }

