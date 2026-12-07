---
branch: laercio/data-entrega-empreendimento
status: in_progress
depends_on: buildings
---

# Feature: Data de entrega do empreendimento

Origem: `docs/discovery/resumo-data-entrega-empreendimento.md`.

## Requisitos

- `REQ-ENT-001`: No edifício, cada torre tem mês de entrega (`YYYY-MM`) e marco pronto para morar. Os dois são opcionais.
- `REQ-ENT-002`: Em loteamento e casas com terreno, o mês e o marco ficam no empreendimento. A quadra não tem data.
- `REQ-ENT-003`: O edifício recusa data no empreendimento. A data da torre fica na torre.
- `REQ-ENT-004`: Sem o marco, a frase é `entrega dez/2027`. Com o marco, `entregue em dez/2027`. Mesma situação e meses diferentes viram faixa. Situações diferentes se juntam com ` · `, em ordem cronológica. Mês vazio fica de fora.
- `REQ-ENT-005`: A frase aparece no painel da construtora, no portal do corretor e no site. Quem tem `buildings.manage` edita. O corretor não edita.
- `REQ-ENT-006`: Publicar não exige mês. Empreendimento já cadastrado recebe a data depois. Trocar o mês substitui o anterior.
