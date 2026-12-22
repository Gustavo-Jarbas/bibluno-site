// Bibluno · bibluno.com.br. Sem dependências, e cada parte é um acréscimo: sem script, a
// página inteira se lê, e a loja continua a um toque.
// 1. medição (Himetrica): só o clique na chamada da loja;
// 2. a barra da loja no celular;
// 3. o sumário das páginas de texto;
// 4. a luz do dia, que acompanha a rolagem na home;
// 5. as dúvidas que o Blu responde;
// 6. a demonstração de uma lição.
(() => {
  'use strict';

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Chamada segura ao Himetrica: o tracker carrega com defer e pode ainda não existir
  // (padrão da instalação do Himetrica). Sem identify: o site não tem login.
  const himetrica = (method, ...args) => {
    const run = () => window.himetrica?.[method]?.(...args);
    if (window.himetrica || document.readyState === 'complete') return run();
    window.addEventListener('load', run, { once: true });
  };

  // Chamada da loja: <a data-store="google_play" data-place="topo" href="…">. Só a loja,
  // a página e o lugar da chamada, nenhum dado pessoal.
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[data-store]');
    if (!link) return;
    himetrica('track', 'store_click', {
      store: link.dataset.store,
      page: window.location.pathname,
      place: link.dataset.place,
    });
  });

  // Barra da loja: só quando nenhuma outra chamada está à vista, para não competir com o
  // selo nem cobrir a demonstração. Sem JS, ela não aparece e os selos continuam na página.
  const storeBar = document.querySelector('[data-store-bar]');
  if (storeBar && 'IntersectionObserver' in window) {
    const inView = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) inView.add(entry.target);
        else inView.delete(entry.target);
      });
      storeBar.classList.toggle('is-visible', inView.size === 0);
    });
    document
      .querySelectorAll('[data-store-spot], .phone-live, .site-footer')
      .forEach((element) => observer.observe(element));
  }

  // Sumário das páginas de texto: aberto no computador (coluna fixa ao lado do texto) e
  // fechado no celular, para o texto começar logo. Sem JS, fica aberto.
  const wide = window.matchMedia('(min-width: 1024px)');
  const tocs = document.querySelectorAll('.toc details');
  const syncToc = () =>
    tocs.forEach((toc) => {
      toc.open = wide.matches;
    });
  if (tocs.length) {
    syncToc();
    wide.addEventListener('change', syncToc);
  }

  // ---------- Um dia no Bibluno ----------

  // A pintura vai da manhã à noite com a rolagem: cada cena que sobe traz a luz dela. A
  // tela do celular e o Blu do palco trocam no meio do caminho.
  const day = document.querySelector('[data-day]');
  if (day) {
    const moments = [...day.querySelectorAll('[data-moment]')];
    const evening = day.querySelector('.light-evening');
    const night = day.querySelector('.light-night');
    const stars = day.querySelector('.stage-stars');
    const clouds = day.querySelector('.stage-clouds');
    // Quanto da cena já chegou: 0 ainda embaixo da tela, 1 no lugar dela.
    const arrived = (element) => {
      const height = window.innerHeight;
      const top = element.getBoundingClientRect().top;
      const share = Math.min(
        1,
        Math.max(0, (height * 0.92 - top) / (height * 0.62)),
      );
      return share * share * (3 - 2 * share);
    };
    let waiting = false;
    const paint = () => {
      waiting = false;
      const dusk = arrived(moments[1]);
      const dark = arrived(moments[2]);
      evening.style.opacity = dusk;
      night.style.opacity = dark;
      stars.style.opacity = dark;
      clouds.style.opacity = 1 - dark;
      day.dataset.light = dark > 0.5 ? 2 : dusk > 0.5 ? 1 : 0;
      day.classList.toggle('is-past', arrived(moments[0]) > 0.25);
    };
    const ask = () => {
      if (waiting) return;
      waiting = true;
      window.requestAnimationFrame(paint);
    };
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    paint();
  }

  // O Blu só corre na chamada final enquanto ela está à vista.
  const final = document.querySelector('.final');
  if (final && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) =>
        final.classList.toggle('is-running', entry.isIntersecting),
      );
    }).observe(final);
  }

  // ---------- O Blu responde ----------

  // Cada dúvida vira um botão, e o Blu responde uma por vez. A pergunta e a resposta já
  // estão na página: aqui só se escolhe qual delas aparece.
  const answers = document.querySelector('[data-talk]');
  if (answers) {
    const blu = answers.parentElement.querySelector('.talk-blu');
    const asks = [...answers.children].map((item, index) => {
      const doubt = item.querySelector('dt');
      const answer = item.querySelector('dd');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ask';
      button.textContent = doubt.textContent.trim();
      answer.id = `resposta-${index + 1}`;
      button.setAttribute('aria-controls', answer.id);
      doubt.replaceChildren(button);
      return { button, answer };
    });
    const show = (chosen) =>
      asks.forEach(({ button, answer }, index) => {
        button.setAttribute('aria-expanded', String(index === chosen));
        answer.hidden = index !== chosen;
      });
    asks.forEach(({ button }, index) => {
      button.addEventListener('click', () => {
        show(index);
        blu.classList.remove('is-talking');
        void blu.offsetWidth;
        blu.classList.add('is-talking');
      });
    });
    answers.closest('.talk').classList.add('is-live');
    show(0);
  }

  // ---------- Demonstração: explicação → pergunta → resultado → conclusão ----------

  const demo = document.querySelector('[data-demo]');
  if (!demo) return;

  const form = demo.querySelector('[data-form]');
  const check = demo.querySelector('[data-action="check"]');
  const scrim = demo.querySelector('[data-scrim]');
  const sheets = {
    help: demo.querySelector('[data-sheet="help"]'),
    feedback: demo.querySelector('[data-sheet="feedback"]'),
  };
  const feedbackTitle = sheets.feedback.querySelector('.sheet-title');
  const options = demo.querySelectorAll('[data-option]');
  const CORRECT = 'a';
  let opener = null;

  // As etapas fora da vista ficam fora do foco e do leitor de tela.
  const steps = {
    explain: demo.querySelector('.step-explain'),
    choose: demo.querySelector('.step-choose'),
    done: demo.querySelector('.step-done'),
  };

  const setInert = (element, value) => {
    element.inert = value;
    if (value) element.setAttribute('aria-hidden', 'true');
    else element.removeAttribute('aria-hidden');
  };

  const go = (step, { focus = true } = {}) => {
    demo.dataset.step = step;
    Object.entries(steps).forEach(([name, element]) =>
      setInert(element, name !== step),
    );
    if (focus) steps[step].querySelector('h3')?.focus({ preventScroll: true });
  };

  const openSheet = (name) => {
    opener = document.activeElement;
    Object.values(steps).forEach((element) => setInert(element, true));
    // O resultado sobe com o chão, sem escurecer as alternativas; o trecho escurece.
    scrim.classList.toggle('is-open', name === 'help');
    sheets[name].classList.add('is-open');
    setInert(sheets[name], false);
    sheets[name].querySelector('.sheet-title').focus({ preventScroll: true });
  };

  const closeSheets = () => {
    scrim.classList.remove('is-open');
    Object.values(sheets).forEach((sheet) => {
      sheet.classList.remove('is-open');
      setInert(sheet, true);
    });
    setInert(steps[demo.dataset.step], false);
  };

  const closeHelp = () => {
    if (!sheets.help.classList.contains('is-open')) return;
    closeSheets();
    opener?.focus({ preventScroll: true });
  };

  const reset = () => {
    form.reset();
    steps.choose.querySelector('.step-body').scrollTop = 0;
    delete demo.dataset.result;
    check.disabled = true;
    options.forEach((option) => {
      option.classList.remove('is-correct', 'is-incorrect');
      option.querySelector('input').disabled = false;
    });
    sheets.feedback.classList.remove('is-correct', 'is-incorrect');
  };

  form.addEventListener('change', () => {
    if (!demo.dataset.result) check.disabled = false;
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const answer = new FormData(form).get('resposta');
    if (!answer || demo.dataset.result) return;
    const right = answer === CORRECT;
    demo.dataset.result = right ? 'correct' : 'incorrect';
    options.forEach((option) => {
      const id = option.dataset.option;
      if (id === CORRECT) option.classList.add('is-correct');
      else if (id === answer) option.classList.add('is-incorrect');
      option.querySelector('input').disabled = true;
    });
    sheets.feedback.classList.add(right ? 'is-correct' : 'is-incorrect');
    feedbackTitle.textContent = right ? 'Isso mesmo!' : 'Quase!';
    check.disabled = true;
    openSheet('feedback');
    revealAnswers();
  });

  // Como no app: a folha do resultado nunca esconde as alternativas marcadas. A etapa
  // rola só o necessário para o fim delas ficar logo acima da folha.
  const revealAnswers = () => {
    const body = steps.choose.querySelector('.step-body');
    const last = options[options.length - 1].getBoundingClientRect();
    // A folha ainda está subindo: o topo final vem da altura dela, não da posição.
    const sheetTop =
      demo.getBoundingClientRect().bottom - sheets.feedback.offsetHeight;
    const overlap = last.bottom + 34 - sheetTop;
    if (overlap > 0)
      body.scrollBy({
        top: overlap,
        behavior: calm.matches ? 'auto' : 'smooth',
      });
  };

  demo.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'practice') go('choose');
    else if (action === 'help') openSheet('help');
    else if (action === 'close') closeHelp();
    else if (action === 'continue') {
      closeSheets();
      go('done');
    } else if (action === 'restart') {
      reset();
      go('explain');
    }
  });

  scrim.addEventListener('click', closeHelp);

  demo.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeHelp();
  });

  Object.values(sheets).forEach((sheet) => setInert(sheet, true));
  go('explain', { focus: false });
})();
