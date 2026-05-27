// ============================================================
// CONFIGURAÇÕES
// ============================================================
const CONFIG = {
  emailAdmin:            "partilhar.agendamento@gmail.com",
  nomeSistema:           "Agendamento — Partilhar",
  fusoHorario:           "America/Recife",
  janelaDias:            30,
  antecedenciaHoras:     24,
  intervaloMinutos:      60,
  horarioInicio:         9,
  horarioFim:            17,
  diasSemana:            [4,6],

  profissionais: [
    {
      nome:     "Eliude Duarte",
      email:    "partilhar.agendamento@gmail.com",
      idAgenda: "6a6ca27e21bfb9a3c1afb0ba0ca3dd04068779b8f1f35e10ec14acac81644511@group.calendar.google.com",
      duracao:  60,
      servicos: ["Consulta"]
    },
    {
      nome:     "Ana Paula",
      email:    "partilhar.agendamento@gmail.com",
      idAgenda: "45374879056b179cdc23ebfedaa8c15c19d724fb3dffa892ec76d95a50c50b1f@group.calendar.google.com",
      duracao:  60,
      servicos: ["Consulta"]
    },
    {
      nome:     "Elizabete",
      email:    "partilhar.agendamento@gmail.com",
      idAgenda: "565f5fd01ddf9140db8e5a61a46fc95bb0ef8e61a3c9c14b97a845beceb38b67@group.calendar.google.com",
      duracao:  60,
      servicos: ["Consulta"]
    }
  ]
};

// ============================================================
// SEÇÃO 1 — PROCESSAMENTO E GOOGLE MEET
// ============================================================

function doGet(e) {
  return HtmlService.createHtmlOutput(gerarHtmlFormulario())
    .setTitle(CONFIG.nomeSistema)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function verificarHistoricoPaciente(email) {
  if (!email) return { jaTemProfissional: false };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName("Agendamentos");
  if (!aba) return { jaTemProfissional: false };
  const dados = aba.getDataRange().getValues();
  for (let i = dados.length - 1; i > 0; i--) {
    if (dados[i][2] && dados[i][2].toString().toLowerCase() === email.toLowerCase()) {
      return { jaTemProfissional: true, nomeProf: dados[i][5] };
    }
  }
  return { jaTemProfissional: false };
}

function processarAgendamento(params) {
  try {
    const { nomeUsuario, emailUsuario, telefone, servico, nomeProfissional, dataStr, horario, jaAtendido, modalidade } = params;
    const prof = buscarProfissional(nomeProfissional);
    const data = parsearData(dataStr);
    const [hh, mm] = horario.split(":").map(Number);
    const inicio = new Date(data);
    inicio.setHours(hh, mm, 0, 0);
    const fim = new Date(inicio.getTime() + (prof.duracao || CONFIG.intervaloMinutos) * 60000);

    const eventResource = {
      summary: `[${modalidade}] ${servico} — ${nomeUsuario}`,
      description: `Paciente: ${nomeUsuario}\nTel: ${telefone}\nTipo: ${jaAtendido === 'nao' ? 'NOVO' : 'RETORNO'}`,
      start: { dateTime: inicio.toISOString() },
      end: { dateTime: fim.toISOString() },
      attendees: [{ email: emailUsuario }, { email: prof.email }],
      conferenceData: modalidade.includes("Online") ? {
        createRequest: {
          requestId: "meet_" + new Date().getTime(),
          conferenceSolutionKey: { type: 'hangoutsMeet' }
        }
      } : null
    };

    const eventoCriado = Calendar.Events.insert(eventResource, prof.idAgenda, { conferenceDataVersion: 1 });
    salvarNaPlanilha({ ...params, status: "CONFIRMADO", idEvento: eventoCriado.id, emailProf: prof.email });

    return { ok: true, mensagem: "Agendamento confirmado!" };
  } catch (e) {
    return { ok: false, mensagem: "Erro técnico: " + e.toString() };
  }
}

// ============================================================
// SEÇÃO 2 — BANCO DE DADOS
// ============================================================

function salvarNaPlanilha(d) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName("Agendamentos");
  if (!aba) {
    aba = ss.insertSheet("Agendamentos");
    aba.appendRow(["DATA REGISTRO","PACIENTE","E-MAIL","TELEFONE","SERVIÇO","PROFISSIONAL","DATA","HORA","MODALIDADE","STATUS","ID","EMAIL PROF","PRIORIDADE"]);
  }
  const prioridadeDesc = (d.jaAtendido === 'nao') ? "1. PRIORIDADE (NOVO)" : "RETORNO";

  aba.appendRow([new Date(), d.nomeUsuario, d.emailUsuario, d.telefone, d.servico, d.nomeProfissional, d.dataStr, d.horario, d.modalidade, d.status, d.idEvento, d.emailProf, prioridadeDesc]);
  
  aba.getRange(2, 1, aba.getLastRow()-1, 13).sort([{column: 13, ascending: true}, {column: 1, ascending: false}]);
  const ultimaLinha = aba.getLastRow();
  const rangeTotal = aba.getRange(2, 1, ultimaLinha - 1, 13);
  aba.getRange("A1:M1").setBackground("#000000").setFontColor("white").setFontWeight("bold");
  aba.autoResizeColumns(1, 13);

  const regras = [
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$M2="1. PRIORIDADE (NOVO)"').setBackground("#27ae60").setFontColor("#ffffff").setBold(true).setRanges([rangeTotal]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$M2="RETORNO"').setBackground("#f1f3f4").setFontColor("#5f6368").setRanges([rangeTotal]).build()
  ];
  aba.setConditionalFormatRules(regras);
}
function buscarProfissional(nome) { return CONFIG.profissionais.find(p => p.nome === nome); }
function parsearData(str) { const p = str.split("-"); return new Date(p[0], p[1]-1, p[2]); }
function getTodasDatasDisponiveis() {
  var datas = [];
  var hoje = new Date();
  var opcoes = { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' };
  for (var i = 1; i <= CONFIG.janelaDias; i++) {
    var c = new Date(hoje);
    c.setDate(hoje.getDate() + i);
    var diaDaSemana = c.getDay();
    if (diaDaSemana === 4 || diaDaSemana === 6) {
      var dataFormatada = c.toLocaleDateString('pt-BR', opcoes);
      dataFormatada = dataFormatada.charAt(0).toUpperCase() + dataFormatada.slice(1);     
      datas.push({
        valor: Utilities.formatDate(c, CONFIG.fusoHorario, "yyyy-MM-dd"),
        texto: dataFormatada
      });
    }
  }
  return datas;
}
function getProfissionaisDisponiveis(dataStr) {
  var data = parsearData(dataStr); // Ela usa a função de apoio aqui!
  var dia = data.getDay();
  var lista = [];
  CONFIG.profissionais.forEach(function(p) {
    if (dia === 4 && (p.nome === "Eliude Duarte" || p.nome === "Ana Paula")) {
      lista.push(p.nome);
    } else if (dia === 6 && p.nome === "Elizabete") {
      lista.push(p.nome);
    }
  });
  return lista;
}
function parsearData(str) { 
  var p = str.split("-"); 
  return new Date(p[0], p[1]-1, p[2]); 
}
function buscarProfissional(nome) { 
  return CONFIG.profissionais.find(function(p) { return p.nome === nome; }); 
}
function getHorariosDisponiveis(nome, dataStr) { return getSlotsDisponiveisDia(buscarProfissional(nome), parsearData(dataStr)); }
function getSlotsDisponiveisDia(prof, data) {
  var agenda = CalendarApp.getCalendarById(prof.idAgenda);
  if (!agenda) return [];  
  var diaDaSemana = data.getDay(); // 4 = Quinta, 6 = Sábado
  var horariosAlvo = [];

  if ((prof.nome === "Eliude Duarte" || prof.nome === "Ana Paula") && diaDaSemana === 4) {
    horariosAlvo = ["14:00", "15:00"];
  } 
  else if (prof.nome === "Elizabete" && diaDaSemana === 6) {
    horariosAlvo = ["09:00", "10:00", "11:00"];
  }
  var slotsDisponiveis = [];
  horariosAlvo.forEach(function(hora) {
    var partes = hora.split(":");
    var inicioSlot = new Date(data);
    inicioSlot.setHours(parseInt(partes[0]), parseInt(partes[1]), 0, 0);
    var fimSlot = new Date(inicioSlot.getTime() + (prof.duracao || 60) * 60000);
    var ocupados = agenda.getEvents(inicioSlot, fimSlot);
    if (ocupados.length === 0 && inicioSlot > new Date()) {
      slotsDisponiveis.push(hora);
    }
  });

  return slotsDisponiveis;
}
// ============================================================
// SEÇÃO 3 — HTML (BANNER COM IMAGEM .JPG)
// ============================================================

function gerarHtmlFormulario() {
  const profs = CONFIG.profissionais.map(p => p.nome);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    /* Fundo com degradê vivo do amarelo para o verde */
    body { 
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
      background: linear-gradient(135deg, #f1c40f 0%, #2ecc71 100%); 
      background-attachment: fixed;
      padding: 30px 15px; 
      display: flex; 
      justify-content: center; 
      align-items: center;
      min-height: 100vh;
      margin: 0;
      box-sizing: border-box;
    }
    
    /* ALTERADO: Fundo do card translúcido para combinar perfeitamente com o degradê traseiro */
    .card { 
      background: rgba(255, 255, 255, 0.92); 
      backdrop-filter: blur(10px); /* Efeito suave de desfoque no fundo */
      border-radius: 20px; 
      box-shadow: 0 20px 40px rgba(0,0,0,0.15); 
      width: 100%; 
      max-width: 480px; 
      overflow: hidden; 
      border: 1px solid rgba(255, 255, 255, 0.4);
    }
    
    /* CONFIGURAÇÃO DO BANNER - MANTIDO INTEGRADO AO CARD */
    .modern-banner {
      width: 100%;
      overflow: hidden;
      line-height: 0; 
      background-color: rgba(255, 255, 255, 0.5);
      display: flex;
      justify-content: center;
      align-items: center;
      padding-top: 15px;
    }
    .modern-banner img {
      width: 100%;
      max-width: 100%;
      height: auto;         
      max-height: 220px;    
      object-fit: contain;  
    }
    
    .content { padding: 30px 25px; }
    .field { margin-bottom: 20px; }
    
    /* Cor do texto das etiquetas ajustada para um tom mais harmônico */
    label { display: block; font-size: 13px; font-weight: 700; color: #274030; margin-bottom: 8px; }
    
    /* ALTERADO: Inputs e selects com fundo levemente adaptado para conversar com o conjunto */
    input, select { 
      width: 100%; 
      padding: 14px; 
      border: 2px solid rgba(46, 204, 113, 0.15); 
      background: rgba(255, 255, 255, 0.8);
      border-radius: 10px; 
      font-size: 15px; 
      box-sizing: border-box; 
      transition: 0.3s; 
      color: #2c3e50;
    }
    input:focus, select:focus { border-color: #27ae60; outline: none; background: #ffffff; box-shadow: 0 0 10px rgba(39,174,96,0.1); }
    
    .btn { width: 100%; padding: 16px; background: #27ae60; color: white; border: none; border-radius: 10px; cursor: pointer; font-weight: bold; font-size: 16px; box-shadow: 0 4px 12px rgba(39,174,96,0.3); transition: 0.3s; }
    .btn:hover { background: #219150; transform: translateY(-2px); }
    .btn:disabled { background: #b2c4b9; color: rgba(255,255,255,0.7); box-shadow: none; transform: none; cursor: not-allowed; }
    
    .alerta { background: #fff9c4; border-radius: 10px; padding: 15px; font-size: 13px; margin-bottom: 20px; border-left: 5px solid #f1c40f; display: none; }
    .alerta button { background: #2c3e50; color: white; border: none; padding: 6px 12px; border-radius: 5px; cursor: pointer; margin-top: 10px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="card" id="form">
    
    <div class="modern-banner">
      <img src="https://i.postimg.cc/3R8Y1rMs/Whats-App-Image-2026-05-20-at-10-40-07.jpg" alt="Banner Partilhar">
    </div>
    
    <div class="content">
      <div class="field">
        <label>Seu melhor E-mail *</label>
        <input type="email" id="emailUsuario" onblur="checarHistorico()" placeholder="exemplo@email.com">
      </div>

      <div id="boxAlerta" class="alerta">
        Identificamos que você já é nosso paciente!<br>
        Seu atendimento costuma ser com: <b id="nomeSugerido"></b>
        <br><button onclick="aceitarSugestao()">Agendar com este profissional</button>
      </div>
      
      <div class="field">
        <label>É sua primeira vez no Grupo Partilhar? *</label>
        <select id="jaAtendido" onchange="validar()">
          <option value="">Selecione...</option>
          <option value="nao">Sim, sou um novo paciente. </option>
          <option value="sim">Não, quero marcar uma consulta de suporte. </option>
        </select>
      </div>

      <div class="field">
        <label>Modalidade de Atendimento *</label>
        <select id="modalidade" onchange="validar()">
          <option value="Presencial">Presencial (Na Unidade)</option>
          <option value="Online (Google Meet)">Online (Vídeo via Google Meet)</option>
        </select>
      </div>

      <div class="field">
        <label>Nome Completo *</label>
        <input type="text" id="nomeUsuario" oninput="validar()" placeholder="Como está no seu documento">
      </div>

      <div class="field">
        <label>WhatsApp / Celular</label>
        <input type="tel" id="telefone" placeholder="(00) 00000-0000">
      </div>

      <div class="field">
        <label>Escolha o Dia do Atendimento *</label>
        <select id="selectData" onchange="carregarProfissionais()">
          <option value="">Carregando datas...</option>
        </select>
      </div>

      <div class="field" id="areaProf" style="display:none">
        <label>Escolha o Profissional *</label>
        <select id="selectProf" onchange="carregarHorarios()">
          <option value="">Selecione o profissional...</option>
        </select>
      </div>

      <div class="field" id="areaHoras" style="display:none">
        <label>Horário Disponível *</label>
        <select id="selectHora" onchange="validar()"></select>
      </div>

      <button class="btn" id="btnOk" onclick="enviar()" disabled>Confirmar Agendamento</button>
    </div>
  </div>

<script>
window.onload = function() {
  google.script.run.withSuccessHandler(function(datas) {
    var selectData = document.getElementById('selectData');
    var html = '<option value="">Selecione o dia</option>';
    datas.forEach(function(d) {
      html += '<option value="' + d.valor + '">' + d.texto + '</option>';
    });
    selectData.innerHTML = html;
  }).getTodasDatasDisponiveis();
};

function carregarProfissionais() {
    var data = document.getElementById('selectData').value; 
    if (!data) return;

    document.getElementById('areaProf').style.display = 'block';
    document.getElementById('areaHoras').style.display = 'none';
    
    google.script.run.withSuccessHandler(function(profs) {
      var selectProf = document.getElementById('selectProf');
      var html = '<option value="">Selecione o profissional</option>';
      
      if (profs && profs.length > 0) {
        profs.forEach(function(p) {
          html += '<option value="' + p + '">' + p + '</option>';
        });
      } else {
        html = '<option value="">Nenhum profissional disponível</option>';
      }
      
      selectProf.innerHTML = html;
    }).getProfissionaisDisponiveis(data);
  }

function carregarHorarios() {
  var p = document.getElementById('selectProf').value;
  var d = document.getElementById('selectData').value;
  if(!p || !d) return;
  google.script.run.withSuccessHandler(function(horas) {
    document.getElementById('areaHoras').style.display = 'block';
    var html = '<option value="">Selecione a hora</option>';
    horas.forEach(function(h) {
      html += '<option value="' + h + '">' + h + '</option>';
    });
    document.getElementById('selectHora').innerHTML = html;
  }).getHorariosDisponiveis(p, d);
}

function checarHistorico() {
  const e = document.getElementById('emailUsuario').value;
  if(e.length < 5) return;
  google.script.run.withSuccessHandler(res => {
    if(res.jaTemProfissional) {
      document.getElementById('nomeSugerido').innerText = res.nomeProf;
      document.getElementById('boxAlerta').style.display = 'block';
      window.profSugerido = res.nomeProf;
    }
  }).verificarHistoricoPaciente(e);
}

function aceitarSugestao() {
  document.getElementById('selectProf').value = window.profSugerido;
  document.getElementById('jaAtendido').value = 'sim';
  document.getElementById('boxAlerta').style.display = 'none';
  carregarDatas();
}

function carregarDatas() {
  var p = document.getElementById('selectProf').value;
  if (!p) return;
  document.getElementById('areaDatas').style.display = 'none';
  document.getElementById('areaHoras').style.display = 'none';
  google.script.run.withSuccessHandler(function(datas) {
    if (!datas || datas.length === 0) {
      return;
    }
    var selectData = document.getElementById('selectData');
    document.getElementById('areaDatas').style.display = 'block';
    var htmlOpcoes = '<option value="">Selecione o dia</option>';
    for (var i = 0; i < datas.length; i++) {
      var d = datas[i];
      var valor = (typeof d === 'object') ? d.valor : d;
      var texto = (typeof d === 'object') ? d.texto : d;
      htmlOpcoes += '<option value="' + valor + '">' + texto + '</option>';
    }
    selectData.innerHTML = htmlOpcoes;
  }).getDatasDisponiveis(p);
}

function validar() {
  const ok = document.getElementById('nomeUsuario').value && 
             document.getElementById('selectHora').value && 
             document.getElementById('jaAtendido').value;
  document.getElementById('btnOk').disabled = !ok;
}

function enviar() {
  const btn = document.getElementById('btnOk'); 
  btn.disabled = true; 
  btn.innerText = "Reservando seu horário...";
  google.script.run.withSuccessHandler(res => {
    if(res.ok) document.getElementById('form').innerHTML = "<div style='padding:60px 25px; text-align:center'><h2 style='color:#27ae60'>Agendamento Confirmado!</h2><p>Enviamos os detalhes e o link do Meet para o seu e-mail.</p></div>";
    else { alert(res.mensagem); btn.disabled = false; btn.innerText = "Confirmar Agendamento"; }
  }).processarAgendamento({
    nomeUsuario: document.getElementById('nomeUsuario').value,
    emailUsuario: document.getElementById('emailUsuario').value,
    telefone: document.getElementById('telefone').value,
    jaAtendido: document.getElementById('jaAtendido').value,
    modalidade: document.getElementById('modalidade').value,
    nomeProfissional: document.getElementById('selectProf').value,
    dataStr: document.getElementById('selectData').value,
    horario: document.getElementById('selectHora').value,
    servico: "Consulta"
  });
}
</script>
</body>
</html>`;
}