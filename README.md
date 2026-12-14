# E-commerce Performance Lab API

API REST local para aulas de testes de performance com k6 e JMeter. A aplicação usa Node.js, Express e armazenamento exclusivamente em memória; não depende de banco de dados nem de serviços externos. Os dados iniciais são criados novamente a cada inicialização.

## Requisitos e instalação

- Node.js 18 ou superior e npm.

Na pasta do projeto:

```bash
npm install
npm start
```

O serviço inicia em `http://localhost:3000`. Para desenvolvimento com reinício automático: `npm run dev`.

## Usuário de demonstração e autenticação

Credenciais: `admin@ecommerce.local` / `123456`.

```bash
curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"email":"admin@ecommerce.local","password":"123456"}'
```

A resposta inclui `token` e `user`. Envie o token nas rotas protegidas usando `Authorization: Bearer <token>`. Também é possível criar uma conta com `POST /auth/register`.

## Endpoints

| Método | Rota | Acesso |
|---|---|---|
| GET | `/status` | Público |
| POST | `/auth/register` | Público |
| POST | `/auth/login` | Público |
| GET | `/auth/me` | JWT |
| GET, POST | `/categories` | POST exige JWT |
| GET | `/categories/:id` | Público |
| GET, POST | `/products` | POST exige JWT |
| GET, PATCH, DELETE | `/products/:id` | PATCH/DELETE exigem JWT |
| GET | `/products/:id/stock` | Público |
| GET | `/search/products` | Público |
| GET, DELETE | `/cart` | JWT |
| POST | `/cart/items` | JWT |
| PATCH, DELETE | `/cart/items/:productId` | JWT |
| GET, POST | `/orders` | JWT |
| GET | `/orders/:id` | JWT |
| PATCH | `/orders/:id/status` | JWT |
| GET, PATCH | `/users/me` | JWT |

As listas de produtos aceitam `category`, `minPrice`, `maxPrice`, `search`, `page` e `limit`. A busca aceita `q`, `category`, `minPrice`, `maxPrice`, `page` e `limit`. `GET /orders` aceita filtro `status`.

## Exemplos

```bash
curl 'http://localhost:3000/products?category=Computers&minPrice=500&maxPrice=5000&page=1&limit=10'
curl 'http://localhost:3000/search/products?q=notebook&category=Computers&minPrice=1000&maxPrice=5000'
curl http://localhost:3000/status
curl http://localhost:3000/cart -H 'Authorization: Bearer SEU_TOKEN'
curl -X POST http://localhost:3000/cart/items -H 'Authorization: Bearer SEU_TOKEN' -H 'Content-Type: application/json' -d '{"productId":10,"quantity":2}'
curl -X POST http://localhost:3000/orders -H 'Authorization: Bearer SEU_TOKEN'
```

Exemplo de resposta paginada: `{"items":[{"id":1,"name":"Notebook Pro 15 1","categoryId":1,"price":49.9,"stock":20,"createdAt":"..."}],"page":1,"limit":10,"total":100,"totalPages":10}`. Um pedido contém `id`, `userId`, `items`, `total`, `status` e `createdAt`.

## Swagger / OpenAPI

Abra [http://localhost:3000/api-docs](http://localhost:3000/api-docs). A especificação JSON fica em `/api-docs/openapi.json`. No Swagger UI, use **Authorize** e informe o JWT para explorar rotas protegidas.

## Testes automatizados

```bash
npm test
```

Os testes usam Jest e Supertest e executam localmente sem serviços externos.

## Testes de performance com k6

Os testes estão em [`test/k6`](test/k6). São necessários Node.js 18+, npm e k6 1.0 ou superior com Web Dashboard. A execução exercita a API local e cria usuários em memória; reiniciar a API limpa esses dados. Use somente ambientes em que você esteja autorizado a aplicar carga.

### Como executar

No PowerShell, na raiz do projeto, instale as dependências e inicie a API:

```powershell
npm ci
npm start
```

Em outro terminal PowerShell, também na raiz, execute:

```powershell
k6 version
$env:BASE_URL = "http://localhost:3000"
$env:K6_WEB_DASHBOARD = "true"
$env:K6_WEB_DASHBOARD_PORT = "-1"
$env:K6_WEB_DASHBOARD_EXPORT = "test\k6\dashboard.html"
k6 run test\k6\performance.js
```

O dashboard exportado estará em [`test/k6/dashboard.html`](test/k6/dashboard.html) e o resumo numérico em [`test/k6/summary.json`](test/k6/summary.json); abra o HTML no navegador. A execução sobrescreve os dois arquivos. `K6_WEB_DASHBOARD_PORT=-1` desativa a interface HTTP, mantendo a exportação HTML. O resumo é gerado pelo `handleSummary` sem incluir o token retornado pelo setup.

Os cenários duram 90 segundos, mais eventual tempo de conclusão das requisições. Por padrão eles rodam simultaneamente: até 3 VUs no modelo fechado e até 100 iterações/s no aberto. O código de saída do k6 será **99** se algum threshold falhar: isso é esperado quando os SLOs são violados, mas também pode indicar problemas de execução, como iterações descartadas. Verifique cada threshold no resumo, não apenas o código de saída.

Variáveis opcionais, definidas no mesmo terminal antes do comando:

| Variável | Padrão | Uso |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | Endereço da API |
| `API_EMAIL` | `admin@ecommerce.local` | Usuário existente para o setup |
| `API_PASSWORD` | `123456` | Senha desse usuário |
| `CLOSED_VUS` | `3` | Pico de VUs do cenário fechado |
| `OPEN_RATE` | `100` | Pico de iterações por segundo do cenário aberto |

`OPEN_RATE` e `CLOSED_VUS` devem ser inteiros positivos. Não use credenciais reais em arquivos versionados. O teste pressupõe a massa inicial de produtos e os endpoints desta API.

### Onde os conceitos foram aplicados

| Conceito | Implementação |
|---|---|
| Ramp-up e ramp-down | Os `stages` dos dois cenários em [`performance.js`](test/k6/performance.js) sobem por 15 s, sustentam a carga por 60 s e descem por 15 s. |
| Think time | `sleep(1)` em `closedModel` simula a pausa do usuário entre jornadas; falhas intermediárias também são seguidas de pausa. |
| Checks | `check` valida autenticação, cadastro, token, perfil e status HTTP das consultas; as consultas medidas usam [`requests.js`](test/k6/lib/requests.js). |
| Thresholds | `options.thresholds` em [`performance.js`](test/k6/performance.js) verifica a duração média até 400 ms e erros da aplicação até 1% **por endpoint**, além de checks do cenário fechado, respostas inválidas, transporte e iterações descartadas. |
| Dados únicos | `closedModel` usa `crypto.randomUUID()` no e-mail de cada cadastro, evitando colisões entre VUs, iterações e execuções. |
| Reaproveitamento de dados | O token retornado pelo login no `setup` é passado a `openModel` e usado em `GET /orders`; o cenário fechado também usa o token do próprio login em `GET /users/me`. |
| Variáveis de ambiente | [`config.js`](test/k6/lib/config.js) lê URL, credenciais e intensidade; as variáveis do dashboard configuram a exportação. |
| Massa externa e SharedArray | [`search-terms.json`](test/k6/data/search-terms.json) é carregado uma vez no `SharedArray` em [`performance.js`](test/k6/performance.js), e seus termos são alternados nas buscas. |
| Setup | `setup()` faz login uma vez, valida a resposta e distribui o token aos VUs; uma falha interrompe a execução. |
| Métricas customizadas | [`metrics.js`](test/k6/lib/metrics.js) define `registration_duration` (Trend), `application_errors`, `invalid_responses` e `transport_errors` (Rate). As três últimas são registradas por endpoint nas consultas do modelo aberto. |
| Modelo fechado | `usuarios_fechado` usa `ramping-vus`: a carga depende do número de VUs e do tempo da jornada cadastro → login → perfil → pausa. |
| Modelo aberto | `throughput_aberto` usa `ramping-arrival-rate`: cada iteração faz **uma** consulta, alternando produtos, busca e pedidos; o alvo é iterações/s, não VUs nem throughput garantido. `dropped_iterations` denuncia falta de capacidade no gerador. As requisições do modelo fechado são adicionais. |
| Modularização | [`performance.js`](test/k6/performance.js) orquestra cenários; [`config.js`](test/k6/lib/config.js), [`requests.js`](test/k6/lib/requests.js), [`metrics.js`](test/k6/lib/metrics.js) e a massa externa separam responsabilidades. |

`application_errors` conta somente respostas HTTP 5xx; seu denominador inclui todas as consultas ao endpoint. Respostas 4xx/3xx inesperadas e falhas de transporte (status 0) são medidas separadamente e devem ser zero para interpretar o resultado como problema da aplicação. Os checks registram respostas diferentes de 200, inclusive 503. Os thresholds de SLO se aplicam aos três endpoints consultados no modelo aberto, não a todos os endpoints da API.

Uma execução real e a análise dos endpoints acima do SLO estão em [`test/k6/EVIDENCIAS.md`](test/k6/EVIDENCIAS.md).
