# Agendamento — Partilhar

Sistema de agendamento de consultas online para o **Grupo Partilhar**, desenvolvido em [Google Apps Script](https://developers.google.com/apps-script). O sistema disponibiliza um formulário web onde pacientes escolhem o dia, o profissional e o horário disponível, e a consulta é registrada automaticamente na Google Agenda e em uma planilha de controle.

## Funcionalidades

- **Formulário web** responsivo para agendamento (servido via `doGet`).
- **Atendimento presencial ou online**, com criação automática de link do **Google Meet** para consultas online.
- **Disponibilidade dinâmica** de datas, profissionais e horários conforme os dias de atendimento de cada profissional.
- **Reconhecimento de paciente recorrente**: ao informar o e-mail, o sistema sugere o profissional do último atendimento.
- **Registro automático** de cada agendamento em uma planilha Google (`Agendamentos`), com priorização de pacientes novos e formatação condicional.
- **Convites de calendário** enviados ao paciente e ao profissional.

## Como funciona

1. O paciente acessa o web app e informa o e-mail.
2. O sistema verifica o histórico e, se já houver atendimento anterior, sugere o profissional habitual.
3. O paciente seleciona modalidade (presencial/online), dia, profissional e horário disponível.
4. Ao confirmar, é criado um evento na agenda do profissional (com Meet quando online) e o registro é salvo na planilha.

## Configuração

Os parâmetros ficam no objeto `CONFIG` em `Código.js`:

| Parâmetro | Descrição |
|-----------|-----------|
| `emailAdmin` | E-mail administrativo do sistema |
| `nomeSistema` | Título exibido no web app |
| `fusoHorario` | Fuso horário (`America/Recife`) |
| `janelaDias` | Quantos dias à frente abrir para agendamento |
| `antecedenciaHoras` | Antecedência mínima para marcar |
| `diasSemana` | Dias da semana disponíveis (4 = quinta, 6 = sábado) |
| `profissionais` | Lista de profissionais, com `nome`, `email`, `idAgenda`, `duracao` e `servicos` |

Cada profissional precisa de um **ID de Google Agenda** próprio, definido em `idAgenda`.

### Regras de disponibilidade atuais

- **Quinta-feira:** Eliude Duarte e Ana Paula (horários 14:00 e 15:00).
- **Sábado:** Elizabete (horários 09:00, 10:00 e 11:00).

## Estrutura do projeto

```
.
├── Código.js          # Lógica do backend, regras de negócio e HTML do formulário
├── appsscript.json    # Manifesto do Apps Script (fuso, serviços, web app)
├── .clasp.json        # Configuração do clasp (deploy via CLI)
└── .gitignore
```

O código está organizado em três seções:

- **Seção 1 — Processamento e Google Meet:** recebe o formulário, cria o evento e (opcionalmente) o Meet.
- **Seção 2 — Banco de dados:** grava e ordena os agendamentos na planilha; funções de apoio de datas, profissionais e horários.
- **Seção 3 — HTML:** gera o formulário com o banner e os estilos.

## Pré-requisitos

- Conta Google com acesso ao Google Apps Script.
- **Serviço Avançado do Google Calendar (v3)** habilitado (já declarado em `appsscript.json`).
- Uma planilha Google associada ao script (a aba `Agendamentos` é criada automaticamente no primeiro registro).
- IDs das Google Agendas de cada profissional.

## Deploy

Você pode editar diretamente no editor do Apps Script ou usar o [clasp](https://github.com/google/clasp):

```bash
# Instalar o clasp
npm install -g @google/clasp

# Autenticar
clasp login

# Enviar o código para o projeto (scriptId já está em .clasp.json)
clasp push
```

Em seguida, publique como **aplicativo web** (`Implantar > Nova implantação > App da Web`). Conforme o `appsscript.json`, o app executa como o usuário que implanta e permite acesso anônimo.

## Licença

Uso interno do Grupo Partilhar. Ajuste conforme necessário.
