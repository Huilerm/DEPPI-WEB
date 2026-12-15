"use client";

import type { UsuarioSessao } from "../../../types";
import { CursosPage } from "../../cursos/lista";

export function InicioProfessor({ usuario }: { usuario: UsuarioSessao }) {
  return <CursosPage modo="inicio" nomeUsuario={usuario.nome} />;
}