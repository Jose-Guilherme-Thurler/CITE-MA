# Portal CITE-MA

Portal do **Centro de Inteligência e Monitoramento da Sociobiodiversidade** (Embrapa Maranhão), com 9 dashboards interativos sobre babaçu, agricultura familiar, mandiocultura e sistemas de produção.

## Estrutura

```
CITE_MA/
├── portal/                  ← o site publicado (arraste esta pasta no Netlify Drop)
│   ├── index.html           ← página inicial com busca e filtros
│   ├── logo.png
│   ├── paineis/             ← os 9 dashboards (nomes normalizados, sem espaços/maiúsculas)
│   └── dados/roca-data.json ← dados do Painel Roça Sustentável (gerado pelo coletor)
├── coletor/
│   ├── coletor_conab.py     ← coleta Conab + Prohort + IPCA e gera o roca-data.json
│   └── historico-base.json  ← base histórica preservada entre coletas
├── .github/workflows/atualizar-dados.yml  ← atualização automática (GitHub Actions)
├── netlify.toml             ← configuração do Netlify (publica a pasta portal/)
└── *.html                   ← arquivos originais dos dashboards (fonte)
```

## Como publicar (gratuito)

### Opção A — Netlify Drop (mais rápida, sem conta GitHub)
1. Acesse https://app.netlify.com/drop
2. Arraste a pasta `portal/` inteira para a página.
3. No painel do Netlify, em *Site settings → Change site name*, escolha `cite-ma` para manter a URL `https://cite-ma.netlify.app`.

> Para **atualizar** o site depois, repita o arraste em *Deploys → drag and drop*.

### Opção B — GitHub + Netlify (recomendada: habilita a atualização automática)
1. Crie um repositório no GitHub (ex.: `cite-ma`) e envie esta pasta inteira:
   ```
   git init
   git add .
   git commit -m "Portal CITE-MA"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/cite-ma.git
   git push -u origin main
   ```
2. No Netlify: *Add new site → Import an existing project → GitHub* → escolha o repositório.
   O `netlify.toml` já configura a pasta `portal/` como raiz do site — não precisa de comando de build.
3. Pronto: cada `git push` (inclusive os commits automáticos do robô de dados) republica o site.

*Alternativa 100% GitHub:* ative o GitHub Pages (Settings → Pages → branch `main`, pasta `/portal` via action) se preferir não usar o Netlify.

## Atualização automática dos dados (Painel Roça Sustentável)

O workflow `.github/workflows/atualizar-dados.yml` roda **nos dias 5 e 20 de cada mês** (e manualmente pela aba *Actions → Run workflow*). Ele:

1. Baixa `PrecosMensalUF.txt` do Portal de Informações da Conab → séries da **farinha de mandioca no MA** (produtor, atacado, varejo).
2. Consulta o servidor Pentaho público da Conab (Prohort/CDA) → **preços diários da mandioca no CEASA/MA – São Luiz**, agrega em média mensal e corrige erros de unidade de digitação (ex.: preços lançados por embalagem em jun/2026).
3. Busca o **IPCA** na API do Banco Central (SGS 433) para o deflacionamento.
4. Mescla com a base histórica e grava `portal/dados/roca-data.json`.
5. Commita e faz push — o Netlify republica o site sozinho.

O painel lê o `roca-data.json` em tempo de execução; se o arquivo não existir (ex.: abrindo o HTML localmente), usa os dados embutidos como fallback.

Para rodar o coletor manualmente:
```
python coletor/coletor_conab.py --debug
```
(Python 3.9+, sem dependências externas.)

## Fontes de dados

- **Conab · Preços Agropecuários** — https://portaldeinformacoes.conab.gov.br/download-arquivos.html
- **Conab · Prohort (Ceasas)** — servidor Pentaho público (`pentahoportaldeinformacoes.conab.gov.br`)
- **BCB · SGS 433 (IPCA)** — https://api.bcb.gov.br

## Notas metodológicas (Painel Roça Sustentável)

- A série de **varejo** da farinha mudou de classificação em set/2025 (de "Grossa Tipo 1" para "D'Água Amarela"); as duas são mantidas como séries separadas para não criar quebra estrutural artificial nos modelos.
- As séries de **atacado** (dez/2025) e **raiz p/ farinha** (ago/2024) foram descontinuadas pela Conab.
- Em jun/2026 o CEASA/MA lançou parte dos preços diários da mandioca em unidade de embalagem (~6 kg); o coletor detecta e normaliza esses valores para R$/kg.
