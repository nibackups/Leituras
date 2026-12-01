/* ============================================================
   MINHAS LEITURAS - app.js
   É aqui que o app "pensa". Ideia central:
     1) Os DADOS ficam na lista `livros` (e são salvos no navegador).
     2) Sempre que algo muda, chamamos render(), que REDESENHA a tela
        inteira a partir dos dados. A tela é sempre um reflexo deles.

   Organização deste arquivo:
     1. Constantes e estado       5. Mapa-múndi
     2. Salvar/carregar dados     6. Aba 1 (nova leitura)
     3. Funções auxiliares        7. Aba 2 (estante)
     4. Capas de livros           8. Aba 3 (indicadores)
                                  9. Eventos e início do app
   ============================================================ */
(function () {
  "use strict"; // modo rigoroso: o navegador avisa de erros bobos

  /* ==========================================================
     1. CONSTANTES E ESTADO
     ========================================================== */

  // Nomes das "gavetas" onde guardamos coisas no navegador.
  // NÃO mude estes nomes, senão os dados já salvos "somem".
  const CHAVE_LIVROS = "leituras:livros";
  const CHAVE_FECHADOS = "leituras:fechados";
  const CHAVE_NOME = "leituras:nome";

  // Números "soltos" ganham nome, para mudar num lugar só
  const LARGURA_MAXIMA_CAPA = 300; // capas são reduzidas para caber no navegador
  const QUALIDADE_CAPA = 0.8;      // qualidade do JPEG (0 a 1)
  const ULTIMO_ANO = 2030;         // último ano que aparece nos filtros

  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez"];

  // Datas são guardadas como texto "AAAA-MM-DD" (ex.: "2026-11-30").
  // Assim dá para ordenar por data só ordenando os textos.
  const adicionarZero = (n) => String(n).padStart(2, "0"); // 5 -> "05"
  const hoje = new Date();
  const anoAtual = String(hoje.getFullYear());
  const mesAtual = adicionarZero(hoje.getMonth() + 1);
  const hojeTexto = anoAtual + "-" + mesAtual + "-" + adicionarZero(hoje.getDate());

  // "Estado" = o que o app precisa lembrar sobre o que está na tela
  const estado = {
    ano1: anoAtual, mes1: mesAtual, // filtros da aba 1
    ano2: anoAtual,                 // filtro da aba 2
    ano3: anoAtual,                 // filtro da aba 3
    aba: 1                          // aba aberta agora
  };

  // Atalho: porId("titulo") encontra o elemento com id="titulo"
  const porId = (id) => document.getElementById(id);

  /* ==========================================================
     2. SALVAR E CARREGAR (localStorage = caderninho do navegador)
     ========================================================== */

  // O caderninho só guarda texto. JSON.stringify transforma dados em
  // texto e JSON.parse faz o caminho de volta.
  // try/catch = rede de segurança: se der erro, o app não quebra.
  function lerDoNavegador(chave, valorPadrao) {
    try {
      const texto = localStorage.getItem(chave);
      return texto ? JSON.parse(texto) : valorPadrao;
    } catch (erro) {
      return valorPadrao;
    }
  }

  function gravarNoNavegador(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch (erro) {
      return false; // por exemplo: armazenamento cheio
    }
  }

  // Versões antigas guardavam cada livro com uma única "data".
  // Hoje cada livro tem uma lista de "leituras" (início e fim).
  // Esta função converte os livros antigos para o formato novo.
  function migrar(lista) {
    lista.forEach((livro) => {
      if (!livro.leituras) {
        livro.leituras = [{ inicio: "", fim: livro.data, aprox: true }];
        livro.status = "final";
        livro.paginas = livro.paginas || 0;
        delete livro.data;
      }
    });
    return lista;
  }

  // Os DADOS do app. Cada livro é uma "ficha", por exemplo:
  // { id, titulo, autor, pais, paginas, lidas, capa, status,
  //   leituras: [ { inicio: "2026-11-01", fim: "" } ] }
  // status = "lendo" ou "final"; fim vazio = leitura em andamento.
  let livros = migrar(lerDoNavegador(CHAVE_LIVROS, []));
  let fechados = lerDoNavegador(CHAVE_FECHADOS, []); // meses fechados: ["2026-10", ...]
  gravarNoNavegador(CHAVE_LIVROS, livros);

  // Salva a lista de livros e avisa se não conseguiu
  function persistir() {
    if (!gravarNoNavegador(CHAVE_LIVROS, livros)) {
      livros = migrar(lerDoNavegador(CHAVE_LIVROS, []));
      porId("aviso").textContent = "Não foi possível salvar: o armazenamento do navegador está cheio.";
      return false;
    }
    porId("aviso").textContent = "";
    return true;
  }

  /* ==========================================================
     3. FUNÇÕES AUXILIARES (pequenas ferramentas reutilizadas)
     ========================================================== */

  // Cria um elemento HTML pelo código: criarElemento("div", "classe", "texto")
  function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto != null) elemento.textContent = texto; // textContent é seguro contra código malicioso
    return elemento;
  }

  // Gera sempre a mesma cor para o mesmo título (usada nas capas sem imagem)
  function corDaCapa(titulo) {
    let matiz = 0;
    for (let i = 0; i < titulo.length; i++) {
      matiz = (matiz * 31 + titulo.charCodeAt(i)) % 360;
    }
    return "hsl(" + matiz + ",30%,40%)";
  }

  const nomeDoMes = (mes) => MESES[parseInt(mes, 10) - 1]; // "03" -> "março"

  // Mostra a data de fim de uma leitura. Se for aproximada: "março de 2026"
  function formatarData(leitura) {
    const [ano, mes, dia] = leitura.fim.split("-");
    return leitura.aprox ? nomeDoMes(mes) + " de " + ano : dia + "/" + mes + "/" + ano;
  }

  const leiturasFeitas = (livro) => livro.leituras.filter((l) => l.fim);

  // Lista de todas as leituras terminadas, de todos os livros.
  // Cada item é { livro, leitura }. Um livro lido 2 vezes gera 2 itens.
  function todasAsLeituras() {
    const lista = [];
    livros.forEach((livro) => {
      leiturasFeitas(livro).forEach((leitura) => lista.push({ livro, leitura }));
    });
    return lista;
  }

  const mesEstaFechado = (anoMes) => fechados.includes(anoMes); // ex.: "2026-10"

  // Anos que aparecem nos filtros: do ano atual até ULTIMO_ANO + anos com leituras
  function anosDisponiveis() {
    const anos = {};
    for (let a = parseInt(anoAtual, 10); a <= ULTIMO_ANO; a++) anos[a] = true;
    todasAsLeituras().forEach((e) => { anos[e.leitura.fim.slice(0, 4)] = true; });
    return Object.keys(anos).sort();
  }

  // Preenche uma lista suspensa de anos e marca o ano escolhido
  function preencherAnos(idDoSelect, anoEscolhido) {
    const select = porId(idDoSelect);
    select.innerHTML = "";
    anosDisponiveis().forEach((ano) => {
      const opcao = criarElemento("option", null, ano);
      opcao.value = ano;
      if (ano === anoEscolhido) opcao.selected = true;
      select.appendChild(opcao);
    });
  }

  // Conta repetições: ["BRA","BRA","ARG"] -> [["BRA",2],["ARG",1]] (mais frequentes primeiro)
  function contar(lista) {
    const contagem = {};
    lista.forEach((item) => { contagem[item] = (contagem[item] || 0) + 1; });
    return Object.keys(contagem).map((k) => [k, contagem[k]]).sort((a, b) => b[1] - a[1]);
  }

  // Dias entre duas datas "AAAA-MM-DD" (no mínimo 1)
  function diasEntre(inicio, fim) {
    const [a1, m1, d1] = inicio.split("-");
    const [a2, m2, d2] = fim.split("-");
    const milissegundos = Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1);
    return Math.max(1, Math.round(milissegundos / 864e5)); // 864e5 = ms em um dia
  }

  const somar = (numeros) => numeros.reduce((total, n) => total + n, 0);
  const virgula = (n) => String(n).replace(".", ","); // 2.5 -> "2,5"

  /* ==========================================================
     4. CAPAS DE LIVROS
     ========================================================== */

  // Monta a capa: a imagem, se existir; senão um quadrado colorido com o título
  function montarCapa(livro) {
    if (livro.capa) {
      const caixa = criarElemento("div", "capa");
      const imagem = criarElemento("img");
      imagem.src = livro.capa;
      imagem.alt = "Capa de " + livro.titulo;
      caixa.appendChild(imagem);
      return caixa;
    }
    const substituta = criarElemento("div", "capa ph", livro.titulo);
    substituta.style.background = corDaCapa(livro.titulo);
    return substituta;
  }

  // Lê o arquivo de imagem e REDUZ o tamanho (desenhando num canvas, uma
  // "tela de desenho invisível"). Assim cada capa ocupa pouco espaço.
  // "callback" é a função que será chamada quando a imagem estiver pronta.
  function reduzirImagem(arquivo, callback) {
    const leitor = new FileReader();
    leitor.onload = () => {
      const imagem = new Image();
      imagem.onload = () => {
        const escala = Math.min(1, LARGURA_MAXIMA_CAPA / imagem.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(imagem.width * escala);
        canvas.height = Math.round(imagem.height * escala);
        canvas.getContext("2d").drawImage(imagem, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL("image/jpeg", QUALIDADE_CAPA)); // imagem vira texto
      };
      imagem.onerror = () => callback("");
      imagem.src = leitor.result;
    };
    leitor.onerror = () => callback("");
    leitor.readAsDataURL(arquivo);
  }

  /* ==========================================================
     5. MAPA-MÚNDI (usa as bibliotecas D3 e Datamaps)
     ========================================================== */

  // Projeção "Equal Earth": é a fórmula matemática que transforma a esfera
  // da Terra em mapa plano. As constantes A1..A4 vêm da fórmula oficial.
  function projecaoEqualEarth(elemento) {
    const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
    const M = Math.sqrt(3) / 2;
    function formula(lambda, phi) {
      const t = Math.asin(M * Math.sin(phi)), t2 = t * t, t6 = t2 * t2 * t2;
      return [
        lambda * Math.cos(t) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))),
        t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))
      ];
    }
    const largura = elemento.clientWidth, altura = elemento.clientHeight;
    const escala = Math.min(largura / 5.6, altura / 2.5);
    const projecao = d3.geo.projection(formula).scale(escala)
      .translate([largura / 2, altura / 2 + 0.1225 * escala]).precision(0.1);
    return { path: d3.geo.path().projection(projecao), projection: projecao };
  }

  // Funções de cor: lê uma variável do CSS, converte "#aabbcc" em números
  // [r,g,b] e mistura duas cores (t=0 só a primeira, t=1 só a segunda)
  const lerVariavelCss = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  function hexParaRgb(cor) {
    cor = cor.replace("#", "");
    if (cor.length === 3) cor = cor.replace(/./g, "$&$&");
    return [0, 2, 4].map((i) => parseInt(cor.substr(i, 2), 16));
  }
  function misturarCores(a, b, t) {
    return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")";
  }

  function desenharMapa() {
    // Agrupa os livros finalizados por país: { BRA: [livro, livro], ARG: [...] }
    const porPais = {};
    livros.forEach((livro) => {
      if (livro.pais && PAISES[livro.pais] && leiturasFeitas(livro).length) {
        (porPais[livro.pais] = porPais[livro.pais] || []).push(livro);
      }
    });

    const conteudo = porId("mapa"), caixa = porId("mapa-wrap");
    conteudo.innerHTML = "";
    const tooltipAntigo = caixa.querySelector(".tip");
    if (tooltipAntigo) caixa.removeChild(tooltipAntigo);

    const codigos = Object.keys(porPais);
    porId("mapa-nota").textContent = codigos.length
      ? "Quanto mais livros de autores de um país, mais forte a cor. Passe o mouse (ou toque) sobre um país pintado para ver os livros."
      : "Informe o país de origem do autor ao começar uma leitura para pintar o mapa.";

    // A "tooltip" é a caixinha que mostra os livros do país
    const dica = criarElemento("div", "tip");
    dica.style.display = "none";
    caixa.appendChild(dica);
    const esconder = () => { dica.style.display = "none"; };

    function mostrar(codigo, evento) {
      const lista = porPais[codigo];
      if (!lista) { esconder(); return; }
      dica.innerHTML = "";
      dica.appendChild(criarElemento("strong", null,
        PAISES[codigo] + " – " + lista.length + (lista.length === 1 ? " livro" : " livros")));
      lista.forEach((livro) => {
        dica.appendChild(criarElemento("div", null, livro.titulo + (livro.autor ? " – " + livro.autor : "")));
      });
      dica.style.display = "block";
      // Posiciona perto do mouse, sem sair da área do mapa
      const area = caixa.getBoundingClientRect();
      let x = evento.clientX - area.left + 12, y = evento.clientY - area.top + 12;
      if (x + dica.offsetWidth > area.width) x = Math.max(0, area.width - dica.offsetWidth);
      if (y + dica.offsetHeight > area.height) y = Math.max(0, evento.clientY - area.top - dica.offsetHeight - 12);
      dica.style.left = x + "px";
      dica.style.top = y + "px";
    }

    try {
      const corBase = hexParaRgb(lerVariavelCss("--terra"));   // países sem livros
      const corForte = hexParaRgb(lerVariavelCss("--star"));   // países com muitos livros
      const dados = {};
      codigos.forEach((codigo) => {
        const n = Math.min(porPais[codigo].length, 6); // a cor para de escurecer em 6 livros
        dados[codigo] = { fillColor: misturarCores(corBase, corForte, 0.45 + 0.55 * (n - 1) / 5) };
      });
      new Datamap({
        element: conteudo,
        setProjection: projecaoEqualEarth,
        fills: { defaultFill: "rgb(" + corBase.join(",") + ")" },
        data: dados,
        geographyConfig: { borderColor: lerVariavelCss("--bg"), borderWidth: 0.5, popupOnHover: false, highlightOnHover: false },
        done: (mapa) => {
          mapa.svg.selectAll(".datamaps-subunit.ATA").style("display", "none"); // esconde a Antártida
          mapa.svg.selectAll(".datamaps-subunit")
            .on("mouseover", (d) => mostrar(d.id, d3.event))
            .on("mousemove", (d) => { if (porPais[d.id]) mostrar(d.id, d3.event); })
            .on("mouseout", esconder)
            .on("click", (d) => mostrar(d.id, d3.event));
        }
      });
      conteudo.addEventListener("click", (e) => {
        if (!(e.target.classList && e.target.classList.contains("datamaps-subunit"))) esconder();
      });
    } catch (erro) {
      // Plano B: se o mapa não carregar (ex.: sem internet), mostra uma lista
      conteudo.innerHTML = "";
      conteudo.style.aspectRatio = "auto";
      conteudo.style.padding = "12px";
      porId("mapa-nota").textContent = "Não foi possível carregar o mapa. Livros por país:";
      codigos.forEach((codigo) => {
        conteudo.appendChild(criarElemento("div", null,
          PAISES[codigo] + ": " + porPais[codigo].map((l) => l.titulo).join(", ")));
      });
    }
  }

  /* ==========================================================
     6. ABA 1: NOVA LEITURA
     ========================================================== */

  // Atualiza a página atual. Chegou na última página? Finaliza o livro.
  function atualizarPagina(livro, valor) {
    if (isNaN(valor)) return;
    valor = Math.max(0, Math.min(valor, livro.paginas)); // mantém entre 0 e o total
    livro.lidas = valor;
    if (valor >= livro.paginas) {
      livro.leituras[livro.leituras.length - 1].fim = hojeTexto;
      livro.status = "final";
      estado.ano1 = anoAtual; // mostra o livro recém-terminado na lista
      estado.mes1 = mesAtual;
    }
    persistir();
    render();
  }

  // Cancela a leitura em andamento. Se o livro nunca foi terminado, ele é apagado.
  function cancelarLeitura(livro) {
    if (leiturasFeitas(livro).length) {
      livro.leituras.pop(); // remove só a leitura em andamento
      livro.status = "final";
      livro.lidas = livro.paginas;
    } else {
      livros = livros.filter((l) => l !== livro);
    }
    persistir();
    render();
  }

  // Remove uma leitura finalizada (e o livro, se era a única)
  function removerLeitura(livro, leitura) {
    livro.leituras = livro.leituras.filter((l) => l !== leitura);
    if (!livro.leituras.length) livros = livros.filter((l) => l !== livro);
    persistir();
    render();
  }

  // Lista suspensa "Reler um livro já registrado"
  function desenharListaDeRelitura() {
    const select = porId("reler");
    select.innerHTML = "";
    const nenhum = criarElemento("option", null, "Nenhum (livro novo)");
    nenhum.value = "";
    select.appendChild(nenhum);
    livros.filter((l) => l.status === "final").forEach((livro) => {
      const opcao = criarElemento("option", null, livro.titulo + (livro.autor ? " – " + livro.autor : ""));
      opcao.value = String(livro.id);
      select.appendChild(opcao);
    });
  }

  // Cartões dos livros em andamento, com barra de progresso
  function desenharLendoAgora() {
    const caixa = porId("lendo");
    caixa.innerHTML = "";
    const emAndamento = livros.filter((l) => l.status === "lendo");
    if (!emAndamento.length) {
      caixa.appendChild(criarElemento("p", "vazio", "Nenhum livro em andamento. Comece uma leitura no formulário acima."));
    }
    emAndamento.forEach((livro) => {
      const cartao = criarElemento("div", "lendo");
      const mini = criarElemento("div", "mini");
      mini.appendChild(montarCapa(livro));
      cartao.appendChild(mini);

      const info = criarElemento("div", "info");
      info.appendChild(criarElemento("div", "t", livro.titulo));
      if (livro.autor) info.appendChild(criarElemento("div", "meta", livro.autor));
      const porcentagem = livro.paginas ? Math.round(livro.lidas / livro.paginas * 100) : 0;
      info.appendChild(criarElemento("div", "meta",
        "Página " + livro.lidas + " de " + livro.paginas + " (" + porcentagem + "%)"));
      const barra = criarElemento("div", "barra"), preenchimento = criarElemento("i");
      preenchimento.style.width = porcentagem + "%";
      barra.appendChild(preenchimento);
      info.appendChild(barra);

      // Campo da página atual + botões
      const linha = criarElemento("div", "pg");
      const campo = criarElemento("input");
      campo.type = "number"; campo.min = "0"; campo.max = livro.paginas; campo.value = livro.lidas;
      campo.setAttribute("aria-label", "Página atual de " + livro.titulo);
      const botao = criarElemento("button", "btn peq", "Atualizar página");
      botao.type = "button";
      botao.addEventListener("click", () => atualizarPagina(livro, parseInt(campo.value, 10)));
      const cancelar = criarElemento("button", "link", "Cancelar leitura");
      cancelar.type = "button";
      cancelar.addEventListener("click", () => cancelarLeitura(livro));
      linha.append(campo, botao, cancelar);
      info.appendChild(linha);

      cartao.appendChild(info);
      caixa.appendChild(cartao);
    });
  }

  // Filtros (mês/ano), contagem, botão "Fechar mês" e lista de finalizados
  function desenharFiltroELista() {
    preencherAnos("fano", estado.ano1);
    const selectMes = porId("fmes");
    selectMes.innerHTML = "";
    const todosOsMeses = criarElemento("option", null, "Todos os meses");
    todosOsMeses.value = "";
    selectMes.appendChild(todosOsMeses);
    MESES.forEach((nome, i) => {
      const opcao = criarElemento("option", null, nome.charAt(0).toUpperCase() + nome.slice(1));
      opcao.value = adicionarZero(i + 1);
      if (opcao.value === estado.mes1) opcao.selected = true;
      selectMes.appendChild(opcao);
    });
    if (!estado.mes1) todosOsMeses.selected = true;

    // Leituras terminadas no período escolhido, da mais recente para a mais antiga
    const doPeriodo = todasAsLeituras()
      .filter((e) => e.leitura.fim.slice(0, 4) === estado.ano1 &&
        (!estado.mes1 || e.leitura.fim.slice(5, 7) === estado.mes1))
      .sort((a, b) => (a.leitura.fim < b.leitura.fim ? 1 : a.leitura.fim > b.leitura.fim ? -1 : 0));

    porId("mes-t").textContent = estado.mes1 ? nomeDoMes(estado.mes1) + " de " + estado.ano1 : estado.ano1;
    porId("s-livros").textContent = doPeriodo.length;

    // Botão "Fechar mês" / "Reabrir mês"
    const fechado = estado.mes1 && mesEstaFechado(estado.ano1 + "-" + estado.mes1);
    const botao = porId("fechar");
    botao.style.display = estado.mes1 ? "" : "none";
    botao.textContent = fechado ? "Reabrir mês" : "Fechar mês";
    botao.className = fechado ? "btn alt" : "btn";
    porId("status").textContent = estado.mes1 ? (fechado ? "Mês fechado" : "Mês aberto") : "";

    const lista = porId("lista");
    lista.innerHTML = "";
    doPeriodo.forEach(({ livro, leitura }) => {
      const item = criarElemento("li"), info = criarElemento("div", "info");
      info.appendChild(criarElemento("div", "t", livro.titulo));
      const detalhes = [];
      if (livro.autor) detalhes.push(livro.autor);
      detalhes.push("finalizado em " + formatarData(leitura));
      if (PAISES[livro.pais]) detalhes.push(PAISES[livro.pais]);
      info.appendChild(criarElemento("div", "meta", detalhes.join(", ")));
      item.appendChild(info);
      // Só dá para remover se o mês ainda estiver aberto
      if (!mesEstaFechado(leitura.fim.slice(0, 7))) {
        const remover = criarElemento("button", "link", "Remover");
        remover.type = "button";
        remover.addEventListener("click", () => removerLeitura(livro, leitura));
        item.appendChild(remover);
      }
      lista.appendChild(item);
    });
    if (!doPeriodo.length) lista.appendChild(criarElemento("li", "vazio", "Nenhum livro finalizado neste período."));
  }

  const desenharAba1 = () => {
    desenharListaDeRelitura();
    desenharLendoAgora();
    desenharFiltroELista();
  };

  /* ==========================================================
     7. ABA 2: ESTANTE DE LIVROS FINALIZADOS
     ========================================================== */
  function desenharAba2() {
    preencherAnos("fano2", estado.ano2);

    // Só entram livros de meses FECHADOS. A ordem é pela primeira data de fim.
    const itens = [];
    livros.forEach((livro) => {
      const datas = leiturasFeitas(livro)
        .filter((l) => l.fim.slice(0, 4) === estado.ano2 && mesEstaFechado(l.fim.slice(0, 7)))
        .map((l) => l.fim).sort();
      if (datas.length) itens.push({ livro, chave: datas[0] });
    });
    itens.sort((a, b) => (a.chave < b.chave ? -1 : a.chave > b.chave ? 1 : 0));

    const expo = porId("expo");
    expo.innerHTML = "";
    if (!itens.length) {
      expo.appendChild(criarElemento("p", "vazio",
        "Nenhum livro finalizado em " + estado.ano2 + ". Os livros aparecem aqui depois que o mês é fechado."));
    }
    const grade = criarElemento("div", "expo");
    expo.appendChild(grade);

    itens.forEach(({ livro }) => {
      const vezes = leiturasFeitas(livro).length;
      const figura = criarElemento("figure", "livro");
      // Ao passar o mouse, mostra todas as datas em que o livro foi lido
      figura.title = "Finalizado em:\n" + leiturasFeitas(livro).slice()
        .sort((x, y) => (x.fim < y.fim ? -1 : 1)).map(formatarData).join("\n");

      if (livro.capa) {
        const embrulho = criarElemento("div", "capa-wrap");
        embrulho.appendChild(montarCapa(livro));
        const x = criarElemento("button", "capa-x", "\u00d7"); // botão "×" para remover a capa
        x.type = "button"; x.title = "Remover capa"; x.setAttribute("aria-label", "Remover capa");
        x.addEventListener("click", () => { livro.capa = ""; persistir(); render(); });
        embrulho.appendChild(x);
        if (vezes >= 2) embrulho.appendChild(criarElemento("span", "badge-x", vezes + "x"));
        figura.appendChild(embrulho);
      }
      const titulo = criarElemento("div", "t", livro.titulo);
      if (!livro.capa && vezes >= 2) titulo.appendChild(criarElemento("span", "x2", vezes + "x"));
      figura.appendChild(titulo);
      if (livro.autor) figura.appendChild(criarElemento("div", "meta", livro.autor));

      // Anexar capa depois: escolhendo um arquivo ou arrastando a imagem
      const campoArquivo = criarElemento("input");
      campoArquivo.type = "file"; campoArquivo.accept = "image/*"; campoArquivo.style.display = "none";
      function anexar(arquivo) {
        if (!arquivo || arquivo.type.indexOf("image/") !== 0) return;
        reduzirImagem(arquivo, (imagem) => {
          if (!imagem) return;
          const capaAntiga = livro.capa;
          livro.capa = imagem;
          if (!persistir()) livro.capa = capaAntiga; // não coube: volta atrás
          render();
        });
      }
      campoArquivo.addEventListener("change", () => anexar(campoArquivo.files[0]));
      figura.addEventListener("dragover", (e) => { e.preventDefault(); figura.classList.add("solta"); });
      figura.addEventListener("dragleave", () => figura.classList.remove("solta"));
      figura.addEventListener("drop", (e) => {
        e.preventDefault();
        figura.classList.remove("solta");
        anexar(e.dataTransfer.files[0]);
      });
      figura.appendChild(campoArquivo);
      if (!livro.capa) {
        const botao = criarElemento("button", "link", "Anexar capa (ou arraste a imagem)");
        botao.type = "button";
        botao.addEventListener("click", () => campoArquivo.click());
        figura.appendChild(botao);
      }
      grade.appendChild(figura);
    });

    if (estado.aba === 2) desenharMapa();
  }

  /* ==========================================================
     8. ABA 3: INDICADORES
     Dividida em duas partes: CALCULAR e DESENHAR.
     ========================================================== */

  // Parte 1: só contas. Devolve os números e os textos dos cartões.
  function calcularIndicadores(ano) {
    const todas = todasAsLeituras();
    const doAno = todas.filter((e) => e.leitura.fim.slice(0, 4) === ano);
    const anoAnterior = todas.filter((e) => e.leitura.fim.slice(0, 4) === String(parseInt(ano, 10) - 1)).length;

    // Livros por mês (lista de 12 números) e os títulos de cada mês
    const porMes = Array(12).fill(0);
    const titulosPorMes = Array.from({ length: 12 }, () => []);
    doAno.forEach((e) => {
      const i = parseInt(e.leitura.fim.slice(5, 7), 10) - 1;
      porMes[i]++;
      titulosPorMes[i].push(e.livro.titulo);
    });
    const maximo = Math.max(...porMes);

    const comPaginas = doAno.filter((e) => e.livro.paginas > 0);
    const totalPaginas = somar(comPaginas.map((e) => e.livro.paginas));
    const maisLongo = [...comPaginas].sort((a, b) => b.livro.paginas - a.livro.paginas)[0];
    const maisCurto = [...comPaginas].sort((a, b) => a.livro.paginas - b.livro.paginas)[0];

    // Só leituras com data de início exata entram na conta de tempo
    const comTempo = doAno.filter((e) => e.leitura.inicio && !e.leitura.aprox);
    const dias = comTempo.map((e) => diasEntre(e.leitura.inicio, e.leitura.fim));
    const somaDias = somar(dias);
    const paginasComTempo = somar(comTempo.filter((e) => e.livro.paginas > 0).map((e) => e.livro.paginas));

    const paises = contar(doAno.filter((e) => PAISES[e.livro.pais]).map((e) => e.livro.pais));
    const autoresRepetidos = contar(doAno.filter((e) => e.livro.autor).map((e) => e.livro.autor.trim()))
      .filter((a) => a[1] > 1);
    // Releitura = leitura que não é a primeira daquele livro
    const releituras = doAno.filter((e) => {
      const fins = leiturasFeitas(e.livro).map((l) => l.fim).sort();
      return fins[0] !== e.leitura.fim;
    }).length;

    // Cada cartão: [valor grande, legenda]. "–" quando não há dados.
    const cartoes = [
      [doAno.length, "livros finalizados em " + ano + (anoAnterior ? " (em " + (parseInt(ano, 10) - 1) + ": " + anoAnterior + ")" : "")],
      [maximo > 0 ? nomeDoMes(porMes.indexOf(maximo) + 1) + " (" + maximo + ")" : "–", "mês com mais livros"],
      [totalPaginas ? totalPaginas.toLocaleString("pt-BR") : "–", "páginas lidas no ano"],
      [maisLongo ? maisLongo.livro.paginas + " págs" : "–", "livro mais longo" + (maisLongo ? ": " + maisLongo.livro.titulo : "")],
      [maisCurto ? maisCurto.livro.paginas + " págs" : "–", "livro mais curto" + (maisCurto ? ": " + maisCurto.livro.titulo : "")],
      [dias.length ? virgula(Math.round(somaDias / dias.length * 10) / 10) + " dias" : "–", "média de dias para terminar um livro"],
      [somaDias && paginasComTempo ? virgula(Math.round(paginasComTempo / somaDias * 10) / 10) + " págs/dia" : "–", "ritmo médio de leitura"],
      [paises.length || "–", "países de origem dos autores"],
      [paises.length ? PAISES[paises[0][0]] + " (" + paises[0][1] + ")" : "–", "país mais lido"],
      [autoresRepetidos.length ? autoresRepetidos.map((a) => a[0] + " (" + a[1] + ")").join(", ") : "–", "autores lidos mais de uma vez"],
      [releituras, "releituras no ano"]
    ];
    return { porMes, titulosPorMes, maximo, cartoes };
  }

  // Números que "sobem" de 0 até o valor final, em 0,7 segundo
  function animarNumero(elemento, alvo) {
    let inicio = null;
    function passo(agora) {
      if (inicio === null) inicio = agora;
      const progresso = Math.min(1, (agora - inicio) / 700);
      elemento.textContent = Math.round(alvo * progresso);
      if (progresso < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }

  // Parte 2: só desenho. Usa o que calcularIndicadores devolveu.
  function desenharAba3() {
    preencherAnos("fano3", estado.ano3);
    const { porMes, titulosPorMes, maximo, cartoes } = calcularIndicadores(estado.ano3);
    const caixa = porId("ind");
    caixa.innerHTML = "";

    // Gráfico de barras por mês. As barras começam com altura 0 e crescem (animação).
    const grafico = criarElemento("div", "meses");
    const barras = [];
    porMes.forEach((valor, i) => {
      const coluna = criarElemento("div");
      coluna.title = nomeDoMes(i + 1) + ": " + valor + (valor === 1 ? " livro" : " livros") +
        (titulosPorMes[i].length ? "\n- " + titulosPorMes[i].join("\n- ") : "");
      coluna.appendChild(criarElemento("span", null, valor));
      const barra = criarElemento("i");
      barra.style.height = "0%";
      coluna.appendChild(barra);
      coluna.appendChild(criarElemento("span", null, MESES_CURTOS[i]));
      grafico.appendChild(coluna);
      barras.push([barra, maximo ? valor / maximo * 70 : 0]); // 70% = altura da maior barra
    });
    caixa.appendChild(grafico);

    // Cartões de estatísticas
    const grade = criarElemento("div", "ind");
    caixa.appendChild(grade);
    cartoes.forEach(([valor, legenda]) => {
      const cartao = criarElemento("div");
      const numero = criarElemento("b", null, typeof valor === "number" ? "0" : valor);
      cartao.appendChild(numero);
      cartao.appendChild(criarElemento("small", null, legenda));
      grade.appendChild(cartao);
      if (typeof valor === "number") animarNumero(numero, valor);
    });

    // Espera 2 quadros para o navegador registrar a altura 0 antes de crescer
    requestAnimationFrame(() => requestAnimationFrame(() => {
      barras.forEach(([barra, altura]) => { barra.style.height = altura + "%"; });
    }));
  }

  /* ==========================================================
     9. EVENTOS E INÍCIO DO APP
     ========================================================== */

  // RENDER: redesenha tudo a partir dos dados (a ideia central do app)
  function render() {
    // Garante que os anos escolhidos ainda existem nas listas
    const anos = anosDisponiveis();
    ["ano1", "ano2", "ano3"].forEach((chave) => {
      if (!anos.includes(estado[chave])) estado[chave] = anos[0];
    });
    desenharAba1();
    desenharAba2();
    desenharAba3();
  }

  // Mostra uma aba e esconde as outras
  function mostrarAba(numero) {
    estado.aba = numero;
    for (let i = 1; i <= 3; i++) porId("aba" + i).hidden = (i !== numero);
    document.querySelectorAll(".abas button").forEach((botao) => {
      botao.setAttribute("aria-selected", String(parseInt(botao.dataset.aba, 10) === numero));
    });
    if (numero === 2) desenharMapa();
    if (numero === 3) desenharAba3();
  }

  // Preenche a lista de países do formulário, em ordem alfabética
  const selectPais = porId("pais");
  Object.keys(PAISES)
    .sort((a, b) => PAISES[a].localeCompare(PAISES[b], "pt"))
    .forEach((codigo) => {
      const opcao = criarElemento("option", null, PAISES[codigo]);
      opcao.value = codigo;
      selectPais.appendChild(opcao);
    });

  // Eventos: "quando isso acontecer, faça aquilo"
  document.querySelectorAll(".abas button").forEach((botao) => {
    botao.addEventListener("click", () => mostrarAba(parseInt(botao.dataset.aba, 10)));
  });
  porId("fano").addEventListener("change", (e) => { estado.ano1 = e.target.value; render(); });
  porId("fmes").addEventListener("change", (e) => { estado.mes1 = e.target.value; render(); });
  porId("fano2").addEventListener("change", (e) => { estado.ano2 = e.target.value; render(); });
  porId("fano3").addEventListener("change", (e) => { estado.ano3 = e.target.value; render(); });

  // Fechar ou reabrir o mês selecionado
  porId("fechar").addEventListener("click", () => {
    const chave = estado.ano1 + "-" + estado.mes1;
    if (fechados.includes(chave)) fechados = fechados.filter((m) => m !== chave);
    else fechados.push(chave);
    gravarNoNavegador(CHAVE_FECHADOS, fechados);
    render();
  });

  // Ao escolher um livro para reler, preenche o formulário com os dados dele
  porId("reler").addEventListener("change", (e) => {
    const livro = livros.find((l) => String(l.id) === e.target.value);
    if (!livro) return;
    porId("titulo").value = livro.titulo;
    porId("autor").value = livro.autor || "";
    porId("pais").value = livro.pais || "";
    porId("paginas").value = livro.paginas || "";
  });

  // Capa escolhida no formulário (por arquivo ou arrastando)
  let capaEscolhida = null;
  function escolherCapa(arquivo) {
    if (!arquivo || arquivo.type.indexOf("image/") !== 0) return;
    capaEscolhida = arquivo;
    porId("capa-info").textContent = "Capa selecionada: " + arquivo.name;
  }
  porId("capa").addEventListener("change", (e) => escolherCapa(e.target.files[0]));
  const zona = porId("zona");
  zona.addEventListener("dragover", (e) => { e.preventDefault(); zona.classList.add("solta"); });
  zona.addEventListener("dragleave", () => zona.classList.remove("solta"));
  zona.addEventListener("drop", (e) => {
    e.preventDefault();
    zona.classList.remove("solta");
    escolherCapa(e.dataTransfer.files[0]);
  });

  // Enviar o formulário = começar uma leitura
  porId("form").addEventListener("submit", (e) => {
    e.preventDefault(); // impede a página de recarregar
    const titulo = porId("titulo").value.trim();
    if (!titulo) return;
    const idDoReler = porId("reler").value;

    function criar(imagem) {
      const paginas = parseInt(porId("paginas").value, 10) || 1;
      const existente = livros.find((l) => String(l.id) === idDoReler);
      if (idDoReler && existente) {
        // Releitura: atualiza o livro e acrescenta uma nova leitura à lista
        existente.titulo = titulo;
        existente.autor = porId("autor").value.trim();
        existente.pais = porId("pais").value;
        existente.paginas = paginas;
        if (imagem) existente.capa = imagem;
        existente.status = "lendo";
        existente.lidas = 0;
        existente.leituras.push({ inicio: hojeTexto, fim: "" });
      } else {
        // Livro novo: cria a ficha
        livros.push({
          id: Date.now() + Math.random(), // número único para identificar o livro
          titulo, autor: porId("autor").value.trim(), pais: porId("pais").value,
          paginas, lidas: 0, capa: imagem || "", status: "lendo",
          leituras: [{ inicio: hojeTexto, fim: "" }]
        });
      }
      if (!persistir()) return;
      // Limpa o formulário
      ["titulo", "autor", "paginas", "capa", "pais", "reler"].forEach((id) => { porId(id).value = ""; });
      capaEscolhida = null;
      porId("capa-info").textContent = "Ou arraste a imagem para cá.";
      render();
    }
    if (capaEscolhida) reduzirImagem(capaEscolhida, criar);
    else criar("");
  });

  // Ao redimensionar a janela, redesenha o mapa (espera 250 ms depois do último ajuste)
  let temporizador;
  window.addEventListener("resize", () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { if (estado.aba === 2) desenharMapa(); }, 250);
  });

  // Entra no app: troca a tela de boas-vindas pelo app principal
  function entrar(nome) {
    porId("tit-pag").textContent = "Leituras de " + nome;
    porId("boas").hidden = true;
    porId("app").hidden = false;
    render();
    mostrarAba(1);
  }

  // INÍCIO: já sabemos o nome? Entra direto. Senão, pergunta.
  let nomeSalvo = null;
  try { nomeSalvo = localStorage.getItem(CHAVE_NOME); } catch (erro) { /* sem acesso ao armazenamento */ }
  if (nomeSalvo) {
    entrar(nomeSalvo);
  } else {
    porId("boas").hidden = false;
    const confirmarNome = () => {
      const nome = porId("nome").value.trim();
      if (!nome) { porId("nome").focus(); return; }
      try { localStorage.setItem(CHAVE_NOME, nome); } catch (erro) { /* continua sem salvar */ }
      entrar(nome);
    };
    porId("entrar").addEventListener("click", confirmarNome);
    porId("nome").addEventListener("keydown", (e) => { if (e.key === "Enter") confirmarNome(); });
  }
})();
