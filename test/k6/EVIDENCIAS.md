# Evidências da execução de carga

## Condições

- Data: 13/12/2026, aproximadamente 22:29–22:30, horário local UTC-03.
- API deste repositório, executada localmente em `127.0.0.1:18347`, com os dados iniciais em memória.
- Gerador: k6 v2.0.0-rc1, Windows; execução simultânea dos dois cenários de [`performance.js`](performance.js).
- Modelo aberto: pico de 100 iterações/s, uma requisição por iteração, alternando os três endpoints abaixo. Modelo fechado: até 3 usuários, com cadastro, login, consulta de perfil e pausa. Ambos tiveram 15 s de subida, 60 s de patamar e 15 s de descida.
- Artefatos da mesma execução: [dashboard HTML](dashboard.html) e [resumo JSON](summary.json). O JSON contém os valores e resultados dos thresholds por endpoint.
- Total: 8.088 requisições HTTP, incluindo setup e modelo fechado. No modelo aberto foram 7.499 consultas; não houve iterações descartadas, respostas inválidas nem falhas de transporte. No modelo fechado, 784 checks passaram e nenhum falhou.

## Resultados

SLO: duração média ≤ 400 ms e taxa de erros da aplicação ≤ 1%. A duração é `http_req_duration`, em milissegundos; a taxa é o número de respostas HTTP 5xx dividido pelo total de consultas medidas ao endpoint. As contagens são da execução completa, incluindo subida e descida.

| Request enviada | Amostras | Duração média | Erros HTTP 5xx | Resultado |
|---|---:|---:|---:|---|
| `GET /products?page=1&limit=10` | 2.500 | 2.116,27 ms | 0 / 2.500 (0%) | Latência acima do SLO |
| `GET /search/products?q=Notebook&limit=10` e demais termos da massa | 2.500 | 1.897,82 ms | 0 / 2.500 (0%) | Latência acima do SLO |
| `GET /orders` com `Authorization: Bearer <token>` | 2.499 | 69,54 ms | 1.710 / 2.499 (68,43%) | Erros acima do SLO |

O token foi obtido por `POST /auth/login` no setup, com as credenciais de demonstração, e reutilizado nas consultas de pedidos. Os termos de busca estão em [`search-terms.json`](data/search-terms.json). As respostas inesperadas 4xx/3xx e falhas de rede foram medidas separadamente e ficaram em zero; portanto, os 1.710 erros de pedidos não foram contabilizados como erros de requisição inválida. Os checks do endpoint de pedidos falharam nessas respostas, como esperado.

## Interpretação

As duas rotas de produtos excederam o limite de latência média e `GET /orders` excedeu o limite de erros: são três achados distintos para a carga e o ambiente observados. O teste terminou com código 99 porque esses thresholds falharam; os thresholds de iterações descartadas, transporte, respostas inválidas e checks do cenário fechado passaram.

Os perfis de degradação deliberadamente implementados em [`src/utils/performance.js`](../../src/utils/performance.js) e aplicados em [`src/app.js`](../../src/app.js) dependem da taxa agregada de requisições do último segundo. Os resultados podem variar conforme máquina, concorrência e aleatoriedade; não demonstram o desempenho de uma implantação remota nem de endpoints não testados. Consulte o dashboard e o resumo para conferir os números e execute novamente conforme o [README](../../README.md).
