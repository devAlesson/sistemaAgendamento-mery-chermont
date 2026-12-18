# Mery Chermont · Sistema de agendamento (front-end)

Versão de **demonstração**: tudo funciona no navegador, com dados fictícios.
O pagamento Pix, o código do WhatsApp, o envio de mensagens e o login são **simulados**
(procure por `// SIMULADO` no código). Na fase do back-end, eles viram reais.

---

## Novidades desta versão

- **Rosa clarinho** (`--cor-botao: #F6D3DC`) em botões, seleções, filtros e na barra do celular (`theme-color` e `manifest.webmanifest`). Como é claro, o texto em cima é escuro. Para texto e links sobre branco usa-se um rosa mais fechado (`--cor-primaria`).
- **Cor de cada profissional**: em Profissionais → Editar → "Cor do cartão" (rosa, lilás, azulzinho, menta, pêssego, areia, cinza). O cartão dela no painel, o avatar e o cartão que a cliente vê na hora de escolher ficam nesse tom. As opções ficam em `js/regras/cores.js` + classes `.tema-*` em `css/componentes.css`.
- **Avisos em vermelho**: "aguardando sinal", pendências, estoque baixo e alertas usam `--status-pendente-*` (vermelho) em `css/variaveis.css`.
- **Preço por profissional**: em Profissionais → Editar, cada serviço marcado tem um campo de preço (vazio = preço padrão). A cliente vê "a partir de R$ X" e o preço exato depois de escolher com quem vai fazer. Regras em `js/regras/pagamento.js` (`precoServico`, `menorPreco`, `precoVaria`). O preço fica gravado no agendamento (`itens`), então mudar a tabela depois não altera agendamentos antigos.
- **Adicionais** no Atendimento: botão "+ Adicional" (descrição + valor) soma no total.
- **Pendências**: "Fechar e deixar o resto pendente" conclui o atendimento com dívida. Tudo aparece na tela **Pendências** (só a dona), com número vermelho no menu, na ficha da cliente e como aviso no próximo atendimento dela. Dá para receber ou mandar lembrete pelo WhatsApp.
- **Loja**: foto e categoria por produto, filtros (busca, categoria, estoque baixo, esgotados, ocultos), **Registrar venda** (só a dona; avulsa ou dentro do atendimento), estoque baixa sozinho, cancelar devolve ao estoque, "pagar depois" vira pendência. A cliente vê a vitrine com fotos na aba Loja. As vendas entram no **Financeiro** (recebido serviços × loja, mais vendidos).

## Como rodar no VS Code

1. Abra a pasta `mery-chermont` no VS Code.
2. Instale a extensão **Live Server** (Ritwick Dey).
3. Clique com o botão direito no `index.html` → **Open with Live Server**.

> Abrir o arquivo com dois cliques **não funciona**: o projeto usa módulos JS
> (`import`/`export`), e o navegador só permite isso quando a página vem de um servidor.

## Roteiro para mostrar para a Mery

**Parte da cliente** (`index.html`)
1. Escolha um ou mais serviços e toque em **Escolher horário**.
2. Para manicure/pedicure, a cliente escolhe **com quem** quer fazer (Mery ou Ana).
   Digite o WhatsApp **(91) 99999-0001** (Juliana, cliente antiga). O código aparece na tela, só na demonstração.
3. Escolha dia e horário, veja o Pix do sinal e toque em **Simular pagamento**.
4. Tela "Agendado!", com endereço, rota e botão para salvar na agenda do celular.

Outros testes:
- **Cliente nova:** qualquer número, ex.: (91) 98888-7777. Ela passa pelo cadastro.
- **Cliente com restrição:** (91) 99999-0008. Ela vê todos os horários indisponíveis, como se a agenda estivesse lotada.

**Painel** (`painel/login.html`) — cada pessoa entra com o próprio usuário:
- `mery` / `mery2026`: dona, acesso total.
- `ana` / `ana2026`: profissional (fictícia), vê e finaliza **só a agenda dela**.
- **Agenda:** o agendamento que você acabou de fazer aparece aqui. Toque nele para ver o **quanto falta pagar**.
- **Encaixe:** coloca a cliente no horário que quiser, **sem sinal**; ela paga tudo no fechamento. Se bater com outro horário, o sistema avisa e pergunta.
- **Profissionais:** cada uma com foto, serviços que faz, dias, horários e intervalo, e login próprio.
- **Foto de perfil:** toque na sua foto no topo do menu para trocar.
- **Serviços:** dá para colocar uma foto pequena em cada um.
- **Link de agendamento:** copiar o link, mandar direto no WhatsApp e mensagem pronta editável para divulgar.
  Também tem um atalho "Copiar link" no topo da Agenda.
- Clientes, serviços, portfólio (dá para enviar foto), loja, mensagens, financeiro, restrições e configurações.

> Importante: os dados ficam no navegador de cada aparelho (localStorage).
> Para demonstrar, use **o mesmo celular** para agendar e para abrir o painel.
> O botão **Restaurar dados** (faixa do topo) volta tudo ao início.

---

## Telas e tamanhos

Tudo foi testado em celular (390 px), tablet em pé (768 px), tablet deitado (1024 px) e computador (1280 px).
No painel: celular usa menu que desliza; tablet e computador têm menu fixo na lateral.

## Ícone na tela inicial do celular

O site já vem pronto para ser "instalado" como app:
- **Página da cliente:** ícone com a logo e o nome **Mery Chermont** (`manifest.webmanifest`).
- **Painel:** ícone com a etiqueta **PAINEL** e o nome **Painel Mery** (`painel/manifest.webmanifest`).

iPhone: Safari > Compartilhar > **Adicionar à Tela de Início**. Android: Chrome > menu ⋮ > **Adicionar à tela inicial** / **Instalar app**.
Se já tinha salvo antes, apague o atalho antigo e salve de novo (o celular guarda o ícone antigo).

## Estrutura

```
index.html              Página da Mery (cliente)
agendar.html            Fluxo de agendamento
painel/                 Páginas do painel da dona
css/
  variaveis.css         Cores, fontes e espaçamentos (a identidade)
  base.css              Regras gerais
  componentes.css       Botões, cards, campos, modais
  cliente.css / painel.css
js/
  api/
    index.js            PONTO DE TROCA: hoje aponta para o mock
    mock.js             "Servidor" simulado (localStorage)
    dados-iniciais.js   Dados fictícios da demonstração
  regras/               Regras de negócio (horários livres, sinal, mensagens)
  telas/                Um arquivo por tela (só mostra e reage a cliques)
  utils/                Ajudantes: DOM seguro, formatação, validação, imagem
assets/img/             Logo e, no futuro, as fotos reais
```

### A ideia principal da arquitetura

As telas **nunca** acessam os dados direto. Sempre pedem para a `api`:

```js
import * as api from '../api/index.js';
const horarios = await api.listarHorariosCliente({ isoDiaTexto, servicoIds });
```

Na fase do back-end, criamos `js/api/servidor.js` com **as mesmas funções**, fazendo
`fetch()` para o servidor, e trocamos uma linha em `js/api/index.js`. Nenhuma tela muda.

## Segurança (o que já está pronto e o que fica para o servidor)

Já no front:
- Todo dado vindo de usuária entra na tela como **texto** (`textContent`), nunca como HTML. Isso evita XSS.
- Validação de todos os campos (telefone, nome, datas, preços, fotos).
- Fotos: só JPG/PNG/WEBP de até 3 MB, redimensionadas antes de guardar.
- Nenhuma senha, token ou chave no código.
- Página com `noindex`: o Google não mostra a demonstração nas buscas.

Fica para o servidor (fase 4):
- Login real (senha com hash, limite de tentativas, cookie seguro).
- Conferir de novo tudo que o front valida. **O navegador pode ser burlado; o servidor não.**
- Decidir se o horário está livre (duas clientes ao mesmo tempo) e aplicar a restrição.
- Pix pelo Mercado Pago (webhook + conferência do pagamento).
- WhatsApp oficial (Meta Cloud API), com código de verificação guardado em hash.
- Backup e LGPD (pedido de exclusão de dados).

## O que ajustar com a Mery

Procure por `[AJUSTAR COM A MERY]` em `js/api/dados-iniciais.js`:
rua e número, link exato do Google Maps, horários de funcionamento, regra de cancelamento,
antecedência mínima, preço e tempo da manutenção de fibra, textos dos serviços e fotos reais
(fachada, rua e portfólio). Pedir autorização dela para usar nome, logo e fotos no link público.

## Publicar no GitHub Pages

1. Crie um repositório **público** no GitHub (ex.: `mery-chermont`).
2. No terminal do VS Code, dentro da pasta:
   ```bash
   git init
   git add .
   git commit -m "Primeira versão da demonstração"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/mery-chermont.git
   git push -u origin main
   ```
3. No GitHub: **Settings → Pages → Branch: main / (root) → Save**.
4. Em 1 a 2 minutos fica no ar em `https://SEU_USUARIO.github.io/mery-chermont/`.
   O painel fica em `.../mery-chermont/painel/login.html`.

A cada ajuste: `git add .`, `git commit -m "o que mudou"` e `git push`. O site atualiza sozinho.
