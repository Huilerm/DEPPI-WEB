"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Curso, MinhaInscricao, UsuarioSessao } from "../../../types";
import { buscarCursos, buscarUrlCapa } from "../../../services/cursosService";
import { buscarMinhasInscricoes } from "../../../services/inscricoesService";
import { Icone } from "../../../components/ui/Icone";
import { saudacao, primeiroNome, dataPorExtenso } from "../../../lib/formatadores";
import { STATUS, dataBR, hora } from "../../cursos/util";

export function InicioAluno({ usuario }: { usuario: UsuarioSessao }) {
  const router = useRouter();
  const [cursos, setCursos] = useState<Curso[]>([]);
  const [inscricoes, setInscricoes] = useState<MinhaInscricao[]>([]);
  const [capas, setCapas] = useState<Record<string, string>>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const [listaCursos, listaInscricoes] = await Promise.all([
          buscarCursos(),
          buscarMinhasInscricoes(),
        ]);
        if (!ativo) return;
        setCursos(listaCursos);
        setInscricoes(listaInscricoes);
        const imagens = await Promise.all(listaCursos.map(async (curso) => {
          try { return [curso.id, await buscarUrlCapa(curso.id)] as const; }
          catch { return [curso.id, null] as const; }
        }));
        if (!ativo) return;
        setCapas(Object.fromEntries(imagens.filter((item): item is readonly [string, string] => Boolean(item[1]))));
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : "Não foi possível carregar os dados da página inicial.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  const emAndamento = useMemo(() => cursos.filter((curso) => curso.status === "ANDAMENTO"), [cursos]);
  const documentosEnviados = useMemo(
    () => inscricoes.reduce((total, inscricao) => total + (inscricao.documentos?.length ?? 0), 0),
    [inscricoes],
  );

  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-8 py-7 max-[760px]:px-4 max-[760px]:py-5">
      <header>
        <h1 className="font-titulo text-[28px] font-bold leading-tight tracking-[-0.02em]">
          {saudacao()}, {primeiroNome(usuario.nome)}
        </h1>
        <p className="mt-1 text-sm text-texto-2">{dataPorExtenso()}</p>
      </header>

      {erro && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-[#f1b8b5] bg-[#fff0ef] px-4 py-3 text-sm text-[#b42318]">
          <Icone nome="warning" tamanho={18} />
          <span className="flex-1">{erro}</span>
          <button type="button" className="underline" onClick={() => window.location.reload()}>Tentar novamente</button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-label="Acesso rápido">
        <Link href="/cursos" className="group flex min-h-[154px] items-center justify-between rounded-xl bg-acento px-7 py-6 text-white transition hover:brightness-95">
          <div>
            <Icone nome="school" tamanho={29} />
            <h2 className="mt-2 font-titulo text-[22px] font-semibold">Ver cursos</h2>
            <p className="mt-1 text-sm text-white/90">
              {carregando ? "Carregando cursos…" : `${cursos.length} ${cursos.length === 1 ? "curso cadastrado" : "cursos cadastrados"}`}
            </p>
          </div>
          <Icone nome="arrow_forward" tamanho={27} className="transition-transform group-hover:translate-x-1" />
        </Link>

        <Link href="/inscricoes" className="group flex min-h-[154px] items-center justify-between rounded-xl border border-borda bg-cartao px-7 py-6 transition hover:bg-fundo">
          <div>
            <Icone nome="assignment" tamanho={29} className="text-acento" />
            <h2 className="mt-2 font-titulo text-[22px] font-semibold">Minhas inscrições</h2>
            <p className="mt-1 text-sm text-texto-2">
              {carregando ? "Carregando inscrições…" : `${inscricoes.length} ${inscricoes.length === 1 ? "inscrição registrada" : "inscrições registradas"} · ${documentosEnviados} documentos enviados`}
            </p>
          </div>
          <Icone nome="arrow_forward" tamanho={27} className="text-texto-2 transition-transform group-hover:translate-x-1" />
        </Link>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-titulo text-[21px] font-semibold">Cursos em andamento</h2>
          <Link href="/cursos" className="text-sm font-medium text-link underline underline-offset-2 hover:text-acento">Ver todos</Link>
        </div>

        {carregando ? (
          <div className="flex min-h-40 items-center justify-center gap-2 rounded-xl border border-borda bg-cartao text-sm text-texto-2">
            <Icone nome="progress_activity" className="animate-spin" /> Carregando cursos…
          </div>
        ) : emAndamento.length === 0 ? (
          <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-borda bg-cartao px-5 text-center">
            <Icone nome="school" tamanho={30} className="text-texto-3" />
            <p className="mt-3 font-semibold">Nenhum curso em andamento no momento</p>
            <p className="mt-1 text-sm text-texto-2">Acesse a lista de cursos para conhecer as opções disponíveis.</p>
            <Link href="/cursos" className="mt-3 text-sm font-semibold text-link underline underline-offset-2">Explorar cursos</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {emAndamento.map((curso) => {
              const status = STATUS[curso.status];
              const lotado = curso.vagasDisponiveis <= 0;
              const percentual = curso.vagas > 0 ? Math.min(100, (curso.vagasOcupadas / curso.vagas) * 100) : 0;
              return (
                <article key={curso.id} onClick={() => router.push(`/cursos/${curso.id}`)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") router.push(`/cursos/${curso.id}`); }} role="link" tabIndex={0} className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-borda bg-cartao transition hover:-translate-y-0.5 hover:shadow-sm">
                  <div className="relative flex h-[116px] items-center justify-between overflow-hidden bg-trilho px-5 py-4">
                    {capas[curso.id] ? (
                      <img src={capas[curso.id]} alt={`Capa de ${curso.nome}`} className="absolute inset-0 size-full object-cover" />
                    ) : (
                      <span className="font-titulo text-[40px] font-bold tracking-tight text-texto-3/35">{curso.nome.split(/\s+/).map(p => p[0]).slice(0, 2).join("").toUpperCase()}</span>
                    )}
                    <span className={`relative z-[1] inline-flex items-center gap-1.5 rounded-full bg-cartao/90 px-2.5 py-1 text-xs font-semibold ${status.classe}`}>
                      <Icone nome={status.icone} tamanho={14} /> {status.rotulo}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2.5 p-4">
                    <h3 className="font-titulo text-base font-semibold leading-snug">{curso.nome}</h3>
                    <p className="text-xs text-texto-2">{curso.Instituicao.nome} · {curso.Instituicao.campus}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-texto-2">
                      <span className="inline-flex items-center gap-1.5"><Icone nome="calendar_month" tamanho={15} />{dataBR(curso.dataInicio)} – {dataBR(curso.dataFim)}</span>
                      <span className="inline-flex items-center gap-1.5"><Icone nome="schedule" tamanho={15} />{hora(curso.horarioInicio)}–{hora(curso.horarioFim)}</span>
                      <span className="inline-flex items-center gap-1.5"><Icone nome="timer" tamanho={15} />{curso.carga_horaria} h</span>
                    </div>
                    <div className="mt-1 flex justify-between text-xs text-texto-2">
                      <span>Vagas</span>
                      <span className="font-mono text-texto">{curso.vagasOcupadas}/{curso.vagas}{lotado ? " · Lotado" : ""}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-trilho">
                      <div className={`h-full rounded-full ${lotado ? "bg-[#999]" : "bg-acento"}`} style={{ width: `${percentual}%` }} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
