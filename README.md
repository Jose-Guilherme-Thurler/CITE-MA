# Portal CITE-MA

Portal do **Centro de Inteligência Territorial e Estratégica do Maranhão (CITE-MA)**, da Embrapa Maranhão: painéis interativos com dados públicos atualizados automaticamente, análises e leitura em linguagem simples.

O site do Netlify publica a pasta `portal/` (ver `netlify.toml`):

- **Portal CITE-MA (novo):** https://cite-ma-embrapa.netlify.app/cite-ma/ — pasta `portal/cite-ma/`
- **Site anterior (preservado, sem alterações):** https://cite-ma-embrapa.netlify.app/ — `portal/index.html` e `portal/paineis/`

As duas versões convivem no mesmo site; o portal novo não substitui o antigo.

## Painéis publicados

| Painel | Arquivo / endereço | Atualização |
|---|---|---|
| Babaçu e quebradeiras de coco (ICBQ, PGPM-Bio, cadeia de valor e uso da terra) | `portal/cite-ma/paineis/babacu-quebradeiras.html` (+ `.js`) | automática |
| Roça Sustentável (preços, previsões e viabilidade econômica; tecnologia que tem como referência o Sistema Bragantino) | `portal/cite-ma/paineis/roca-sustentavel.html` | automática |
| Agricultura familiar no Matopiba (conjuntura econômica e territorial dos 337 municípios, 2013–2025) | `portal/cite-ma/paineis/conjuntura-af-matopiba.html` (+ `.js`) | anual (manual) |
| Guia de abelhas sem ferrão do Maranhão (Aluisio José Pereira e Alexandre Piccinini) | https://aluisiopereirae.github.io/guiapi/ | externo |

O painel do babaçu reúne os antigos módulos `icbq-monitor`, `icbq-modulo2` e `icbq-modulo3`, que continuam no site anterior. Os dois sites leem os mesmos arquivos de dados em `portal/dados/`.

## Estrutura

```
portal/                      ← site publicado no Netlify
├── index.html, paineis/     ← site anterior (preservado)
├── dados/                   ← roca-data.json, babacu-data.json (gerados pelos coletores; usados pelos dois sites)
│                              matopiba-dados.json, matopiba-geo.json (painel do Matopiba; atualização anual)
└── cite-ma/                 ← PORTAL NOVO
    ├── index.html           ← apresentação + catálogo
    ├── paineis.json         ← CATÁLOGO: um objeto por painel
    ├── assets/              ← identidade visual (cite-pub.css/js) e marca Embrapa (SVG)
    ├── img/                 ← fotos (com crédito) e miniaturas dos painéis
    └── paineis/             ← painéis
coletor/
├── coletor_conab.py         ← Roça Sustentável
├── coletor_babacu.py        ← Babaçu
├── historico-base.json      ← base histórica da Roça
└── babacu-base.json         ← base histórica do Babaçu (inclui MapBiomas, custos Conab, fretes)
scripts/
├── embutir_roca.py          ← atualiza a cópia offline das séries no HTML da Roça
├── embutir_dados.py         ← embute um JSON de dados em um painel
└── matopiba_complementos.py ← regiões do IBGE, composição por produto, rebanho e leite do painel do Matopiba
.github/workflows/atualizar-dados.yml
```

## Como incluir um novo painel no portal

1. Coloque o arquivo em `portal/cite-ma/paineis/` (ou use o endereço externo) e uma miniatura 16:9 em `portal/cite-ma/img/`.
2. Acrescente um objeto em `portal/cite-ma/paineis.json` → `paineis` com: `id`, `titulo`, `subtitulo`, `resumo` (2–4 frases em linguagem simples), `tema` (chave de `temas`; crie um tema novo se preciso), `url`, `externo`, `status` (`publicado` ou `em-preparacao`), `publicado_em` (AAAA-MM), `atualizacao`, `destaques`, `fontes`, `autores` (nome, vínculo e URL do perfil na Embrapa) e `imagem`.
3. Para seguir a identidade visual, carregue no painel `../assets/cite-pub.css` e `../assets/cite-pub.js` e use:
   - `CitePub.topo('#topo',{raiz:'../'})` e `CitePub.rodape('#rodape',{raiz:'../'})` (cabeçalho e rodapé com a marca Embrapa);
   - `CitePub.autor('#autor')` (cartão de autoria) e `CitePub.ficha('#ficha', {...})` (identificação, como citar, direitos);
   - figuras com `data-fig` e `.fig-tit` (título abaixo) e tabelas com `data-tab` e `.tab-tit` (título acima), seguidas de `.fig-fonte` / `.tab-fonte`; `CitePub.numerar()` numera tudo;
   - `CitePub.graficos(Chart)` para tooltips, números (vírgula decimal) e datas (ex.: Out./2026) no padrão do Manual.

## Padrão editorial

Os painéis aplicam as regras do *Manual de produção editorial da Embrapa* (2023) cabíveis a um conteúdo interativo: identificação institucional (Embrapa Maranhão), autoria com formação e vínculo, figuras numeradas com título abaixo e nota "Fonte:", tabelas numeradas com título acima e sem fios verticais, siglas por extenso nos títulos, números com vírgula decimal, "R$ 4,42", "25%" sem espaço, mês/ano como "Out./2026", referências no formato ABNT adotado pela Embrapa e aviso de direitos autorais (Lei nº 9.610).

O Manual não aceita HTML como formato das séries com ISSN (exceto versões adicionais de Sistemas de Produção e Eventos Técnicos & Científicos). Se algum painel for submetido ao Comitê Local de Publicações como fascículo de série (por exemplo, Documentos), será necessária uma versão em PDF diagramada no projeto gráfico da série; o painel interativo segue como complemento.

## Atualização automática dos dados

O workflow roda **nos dias 5 e 20 de cada mês** (e manualmente em *Actions → Run workflow*):

- **Roça Sustentável** (`coletor_conab.py`): Conab (preços mensais e semanais por UF, Prohort diário das Ceasas, preços mínimos), BCB (IPCA), IBGE (LSPA e PAM) e NASA POWER (chuva).
- **Babaçu** (`coletor_babacu.py`): Conab (amêndoa, azeite e óleo de babaçu; PGPM-Bio), DIEESE (cesta básica de São Luís, Belém, Palmas, Teresina e Fortaleza), BCB (IPCA, salário mínimo, PTAX), IBGE/PEVS (produção de amêndoa) e Comexstat (exportações de óleo de babaçu).

Regras de robustez:
- A base de cada execução é o histórico + a última publicação: se uma fonte cair, nada já publicado é apagado (em nov/2026 uma falha desse tipo tinha feito as séries da Roça voltarem para jun/2026).
- O servidor Pentaho/CDA da Conab passou a apresentar certificado de outro host em nov/2026. O coletor tenta com espera crescente e, se persistir, usa os arquivos abertos do Portal de Informações da Conab (`PrecosMensalUF.txt`, `PrecosSemanalUF.txt`, `ProhortDiario.txt`). A verificação TLS nunca é desativada.
- O mês corrente só entra com ao menos 10 cotações diárias.
- Avisos de cada coleta ficam no campo `erros` dos JSONs e aparecem na seção de metodologia do painel do babaçu.

Rodar manualmente (Python 3.9+, sem dependências externas):
```
python coletor/coletor_conab.py --debug
python coletor/coletor_babacu.py
python scripts/embutir_roca.py
python scripts/embutir_dados.py portal/dados/babacu-data.json portal/cite-ma/paineis/babacu-quebradeiras.html
```

Atualização manual (quando houver nova edição): MapBiomas, custos de produção do babaçu e da soja (Conab) e fretes (Sifreca) — blocos `estatico` em `coletor/babacu-base.json`.

## Atualização anual do painel do Matopiba

O painel "Agricultura familiar no Matopiba" não tem coleta automática: seus dados vêm da análise do Relatório de Conjuntura (Série Documentos), que combina IBGE, Sicor, FNDE, PAA e MapBiomas. Quando sair um novo ano:

1. Rode a análise do pacote de reprodução do estudo; o script `p04_painel_dados.py` gera o `dados.json` e o `geo.json` do painel.
2. Acrescente as regiões do IBGE, a composição por produto do último ano, o rebanho bovino e a produção de leite (os campos de área e valor adicionado são copiados do arquivo publicado):
```
python scripts/matopiba_complementos.py caminho/para/dados.json portal/dados/matopiba-dados.json --anterior portal/dados/matopiba-dados.json
```
   Confira a aquicultura antes de publicar. A partir de 2025, a tabela 3940 do IBGE traz o subtotal "Peixes" além das espécies, e a análise original o somou junto, contando duas vezes R$ 427,8 milhões em 2025. O arquivo publicado já foi corrigido: usa só o total da tabela e recalcula os agregados (valor da produção, participações, quocientes locacionais, concentração e shift-share). Se a análise do estudo não for ajustada, a próxima rodada repete o erro.
3. Copie o `geo.json` para `portal/dados/matopiba-geo.json` se a malha mudar.
4. Revise os números citados nos textos de leitura estratégica de cada aba (`portal/cite-ma/paineis/conjuntura-af-matopiba.html`), nos destaques do topo e na data de atualização (`atualizado` em `conjuntura-af-matopiba.js`). As leituras do mapa dinâmico e do Explorador são calculadas a partir dos dados e se ajustam sozinhas.

## Créditos das imagens

Fotos de Ruan Pororoca e Carlos Santiago (Embrapa), publicadas na notícia “Roça Sustentável aumenta a produtividade da agricultura familiar no Maranhão”, de Guilhermina Cayres (Embrapa), na notícia “Inovação sustentável com babaçu dá autonomia a quebradeiras de coco do Maranhão” (Portal Embrapa). Marca Embrapa em vetor conforme o padrão dos sites de Unidade, o mesmo usado no Guia de abelhas sem ferrão do Maranhão.
