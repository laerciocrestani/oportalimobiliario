---
version: alpha
name: O Portal Imobiliário
description: Painéis admin, construtora e corretor. Mesma identidade visual. Light mode é o padrão.
colors:
  primary: "oklch(0.553 0.195 38.402)"
  on-primary: "oklch(0.98 0.016 73.684)"
  canvas: "oklch(1 0 0)"
  ink: "oklch(0.145 0 0)"
  muted: "oklch(0.556 0 0)"
  border: "oklch(0.922 0 0)"
  destructive: "oklch(0.577 0.245 27.325)"
  warning: "oklch(0.75 0.16 75)"
typography:
  body:
    fontFamily: Inter Variable
    fontWeight: 400
  heading:
    fontFamily: Inter Variable
    fontWeight: 600
rounded:
  md: 0.625rem
components:
  button:
    rounded: "{rounded.md}"
  card:
    rounded: "{rounded.md}"
  sidebar:
    background: "oklch(0.985 0 0)"
---

## Overview

Produto operacional de incorporação imobiliária. Três portais (admin, construtora, corretor) compartilham um único tema. Densidade compacta, estilo shadcn `base-nova`. Sidebar inset à esquerda e header com título da página.

## Colors

Um único acento terracota (`primary`). Neutros frios no fundo, texto e bordas. Charts na mesma família do primary, do claro ao escuro. Light mode é o padrão; dark mode existe e usa o primary mais escuro.

## Typography

Inter Variable em título e corpo. Sem serifa e sem fonte display.

## Layout

Shell fixo: sidebar + header + conteúdo. Conteúdo em coluna, gap curto, padding pequeno. Cards para KPIs e atalhos. Tabelas e kanban continuam densos.

## Do's and Don'ts

- Use as classes do tema (`bg-primary`, `text-muted-foreground`, `rounded-md`).
- Mantenha os três portais com a mesma paleta.
- Não crie variante nova de botão.
- Não misture os temas do site público (luxo, tech, dark).
