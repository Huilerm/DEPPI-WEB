"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Curso, UsuarioSessao } from "../../../types";
import {
  buscarCursos,
  buscarMinhasInscricoes,
  buscarUrlCapa,
  type MinhaInscricao,
} from "../../../lib/api";
import { dataPorExtenso, primeiroNome } from "../../../lib/formatadores";
import { resumoObrigatorios } from "../../../lib/documentos";
import { Icone } from "../../../components/ui/Icone";
import { STATUS, dataBR, hora } from "../../cursos/util";
import { CAPA_FUNDO, SELO } from "../../../components/ui/estilos";

function plural(n: number, singular: string, pluralTxt: string) {
  return `${n} ${n === 1 ? singular : pluralTxt}`;
}

export function InicioAluno({ usuario }: { usuario: UsuarioSessao }) {
  const [cursos, setCursos] = useState<Curso[]>([]);
  const [inscricoes, setInscricoes] = useState<MinhaInscricao[]>([]);
  const [capas, setCapas] = useState<Record<string, string>>({});
  const [capasComErro, setCapasComErro] = useState<Record<string, boolean>>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const [listaCursos, listaInscricoes] = await Promise.all([
          buscarCursos(),
          buscarMinhasInscricoes().catch(() => [] as MinhaInscricao[]),
        ]);
        if (!ativo) return;
        setCursos(listaCursos);
        setInscricoes(listaInscricoes);
        setCarregando(false);

        // capas só dos cursos que aparecem na tela
        const exibidos = listaCursos.filter((c) => c.status === "ANDAMENTO").slice(0, 3);
        const resultados = await Promise.all(
          exibidos.map(async (c) => [c.id, await buscarUrlCapa(c.id).catch(() => null)] as const),
        );
        if (!ativo) return;
        const mapa: Record<string, string> = {};
        resultados.forEach(([id, url]) => { if (url) mapa[id] = url; });
        setCapas(mapa);
      } catch (e) {
        if (!ativo) return;
        setErro(e instanceof Error ? e.message : "Não foi possível carregar os dados.");
        setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  const abertas = useMemo(
    () => cursos.filter((c) => c.status === "ANDAMENTO" && c.vagasDisponiveis > 0).length,
    [cursos],
  );
  const emAndamento = useMemo(() => cursos.filter((c) => c.status === "ANDAMENTO").slice(0, 3), [cursos]);

  const documentosFaltando = useMemo(
    () => inscricoes
      .filter((i) => i.status === "PENDENTE")
      .reduce((total, i) => total + resumoObrigatorios(i.documentos ?? []).faltando.length, 0),
    [inscricoes],
  );

  const resumoInscricoes = inscricoes.length === 0
    ? "Você ainda não se inscreveu em nenhum curso"
    : `${plural(inscricoes.length, "inscrição", "inscrições")}${
        documentosFaltando > 0 ? ` · ${documentosFaltando === 1 ? "falta 1 documento" : `faltam ${documentosFaltando} documentos`}` : ""
      }`;

  return (
    <div className="flex flex-col gap-6 px-8 py-7 max-[760px]:px-4">
      <div>
        <h1 className="font-titulo text-[28px] font-bold leading-[1.2] tracking-[-0.01em]">Olá, {primeiroNome(usuario.nome)}</h1>
        <p className="mt-1 text-texto-2">{dataPorExtenso()}</p>
      </div>

      {erro && <p role="alert" className="text-xs text-[#b42318]">{erro}</p>}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link href="/cursos" className="group flex items-end justify-between gap-4 rounded-xl bg-acento px-[26px] py-6 text-white transition hover:bg-[#9a3412]">
          <div className="flex flex-col gap-2">
            <Icone nome="school" tamanho={26} />
            <strong className="mt-1 font-titulo text-[24px] font-semibold leading-tight">Ver cursos</strong>
            <span className="text-[14px] opacity-95">
              {carregando ? "Carregando…" : `${plural(abertas, "curso", "cursos")} com inscrições abertas`}
            </span>
          </div>
          <Icone nome="arrow_forward" tamanho={26} className="transition group-hover:translate-x-0.5" />
        </Link>

        <Link href="/inscricoes" className="group flex items-end justify-between gap-4 rounded-xl border border-borda bg-cartao px-[26px] py-6 transition hover:bg-trilho/60">
          <div className="flex flex-col gap-2">
            <Icone nome="assignment" tamanho={26} cor="var(--acento)" />
            <strong className="mt-1 font-titulo text-[24px] font-semibold leading-tight">Minhas inscrições</strong>
            <span className="text-[14px] text-texto-2">{carregando ? "Carregando…" : resumoInscricoes}</span>
          </div>
          <Icone nome="arrow_forward" tamanho={26} className="transition group-hover:translate-x-0.5" />
        </Link>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-titulo text-[20px] font-semibold">Cursos em andamento</h2>
          <Link href="/cursos" className="text-[14px] text-link underline-offset-2 hover:underline">Ver todos</Link>
        </div>

        {!carregando && emAndamento.length === 0 && !erro && (
          <p className="rounded-xl border border-borda bg-cartao px-5 py-8 text-center text-sm text-texto-2">Nenhum curso em andamento no momento.</p>
        )}

        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-5">
          {emAndamento.map((c) => {
            const s = STATUS[c.status];
            const lotado = c.vagasDisponiveis <= 0;
            const pct = c.vagas > 0 ? Math.min(100, (c.vagasOcupadas / c.vagas) * 100) : 0;
            return (
              <Link key={c.id} href={`/cursos/${c.id}`} className="flex flex-col overflow-hidden rounded-[10px] border border-borda bg-cartao transition hover:shadow-md">
                <div className={`${CAPA_FUNDO} h-[115px] px-3.5 py-2.5`}>
                  {capas[c.id] && !capasComErro[c.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="absolute inset-0 z-0 size-full object-cover" src={capas[c.id]} alt={`Capa do curso ${c.nome}`}
                      onError={() => setCapasComErro((a) => ({ ...a, [c.id]: true }))} />
                  ) : (
                    <b className="relative z-[1] font-titulo text-[34px] font-bold leading-none text-texto-3 opacity-60">
                      {c.nome.split(/\s+/).filter((p) => p.length > 2).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || c.nome.slice(0, 2).toUpperCase()}
                    </b>
                  )}
                  <span className={`${SELO} ${s.classe} absolute bottom-2.5 right-3 z-[2]`}>
                    <Icone nome={s.icone} tamanho={14} />{s.rotulo}
                  </span>
                </div>
                <div className="flex flex-col gap-2 p-4">
                  <h3 className="font-titulo text-[16px] font-semibold leading-[1.3]">{c.nome}</h3>
                  <small className="text-xs text-texto-2">{c.Instituicao.nome} · {c.Instituicao.campus}</small>
                  <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-texto-2 [&_span]:inline-flex [&_span]:items-center [&_span]:gap-[5px]">
                    <span><Icone nome="calendar_month" tamanho={14} />{dataBR(c.dataInicio)} – {dataBR(c.dataFim)}</span>
                    <span><Icone nome="schedule" tamanho={14} />{hora(c.horarioInicio)}–{hora(c.horarioFim)}</span>
                    <span><Icone nome="timer" tamanho={14} />{c.carga_horaria} h</span>
                  </div>
                  <div className="mt-1 flex justify-between text-xs text-texto-2">
                    <span>Vagas</span>
                    <code className="font-mono text-texto">{c.vagasOcupadas}/{c.vagas}{lotado ? " · lotado" : ""}</code>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-[9px] bg-trilho">
                    <i className={`block h-full ${lotado ? "bg-[#6b6b6b]" : "bg-acento"}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
