(() => {
  const demo = document.querySelector("[data-api-demo]");
  if (!demo) return;

  const stages = [
    {
      title: "Estimativa inicial",
      note: "Sem amostras dos dois poços, o mapa mostra uma estimativa inicial para toda a área."
    },
    {
      title: "Amostra do poço A",
      note: "A primeira amostra indica um óleo mais denso perto do poço A. O mapa é revisto nessa região."
    },
    {
      title: "Amostra do poço B",
      note: "A segunda amostra indica um óleo mais leve perto do poço B. Entre os poços, as cores ainda representam estimativas."
    }
  ];
  const wells = [
    { id: "a", x: 0.29, y: 0.39, sample: 31 },
    { id: "b", x: 0.73, y: 0.62, sample: 38 }
  ].map(well => ({
    ...well,
    marker: demo.querySelector(`.pg-api-well-${well.id}`),
    reading: demo.querySelector(`[data-api-${well.id}]`),
    status: demo.querySelector(`[data-api-${well.id}-status]`)
  }));
  // Superfície sintética para a demonstração visual.
  const background = (x, y) => 33 + 5 * x - 2.8 * y + Math.sin(5 * x + 3 * y);
  const from = 28;
  const to = 40;
  const palette = [[27, 44, 91], [41, 99, 139], [60, 164, 155], [172, 199, 114], [255, 218, 128]];
  const colorScale = demo.querySelector(".pg-api-scale-bar");
  colorScale.style.backgroundImage = `linear-gradient(90deg, ${palette.map(rgb => `rgb(${rgb.join(" ")})`).join(", ")})`;

  function estimate(x, y, stage) {
    let value = background(x, y);
    for (let index = 0; index < stage; index++) {
      const well = wells[index];
      const distance = Math.hypot((x - well.x) * 1.5, y - well.y);
      const influence = Math.max(0, 1 - (distance / 0.48) ** 2) ** 2;
      value += (well.sample - background(well.x, well.y)) * influence;
    }
    return value;
  }

  const frames = [...demo.querySelectorAll("[data-api-frame]")];
  for (const [stage, canvas] of frames.entries()) {
    const context = canvas.getContext("2d");
    if (!context) return;
    const { width, height } = canvas;
    const image = context.createImageData(width, height);
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        const value = estimate(column / (width - 1), row / (height - 1), stage);
        const scale = (palette.length - 1) * (Math.max(from, Math.min(to, value)) - from) / (to - from);
        const interval = Math.min(palette.length - 2, Math.floor(scale));
        const mix = scale - interval;
        const [start, end] = [palette[interval], palette[interval + 1]];
        const offset = (row * width + column) * 4;
        const contour = Math.abs(value - Math.round(value / 2) * 2) < 0.022 ? 12 : 0;
        for (let channel = 0; channel < 3; channel++) {
          image.data[offset + channel] = start[channel] + (end[channel] - start[channel]) * mix - contour;
        }
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  for (const well of wells) {
    well.marker.style.left = `${well.x * 100}%`;
    well.marker.style.top = `${well.y * 100}%`;
  }

  const title = demo.querySelector("[data-api-stage]");
  const note = demo.querySelector("[data-api-note]");
  const range = demo.querySelector("#api-etapa");
  const play = demo.querySelector("[data-api-play]");
  const format = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
  const last = stages.length - 1;
  let timer;

  function show(stage) {
    frames.forEach((frame, index) => frame.classList.toggle("is-active", index === stage));
    title.textContent = stages[stage].title;
    note.textContent = stages[stage].note;
    range.value = stage;
    range.setAttribute("aria-valuetext", stages[stage].title);
    for (const [index, well] of wells.entries()) {
      const measured = index < stage;
      const value = measured ? well.sample : estimate(well.x, well.y, stage);
      well.reading.textContent = `${format.format(value)} °API`;
      well.status.textContent = measured ? "Amostra fictícia" : "Estimado";
      well.marker.classList.toggle("is-sampled", measured);
    }
  }

  function stop() {
    clearInterval(timer);
    timer = undefined;
    play.textContent = "Reproduzir";
  }

  range.addEventListener("input", () => {
    stop();
    show(Number(range.value));
  });
  play.addEventListener("click", () => {
    if (timer !== undefined) {
      stop();
      return;
    }
    if (Number(range.value) === last) show(0);
    play.textContent = "Pausar";
    timer = setInterval(() => {
      const next = Number(range.value) + 1;
      show(next);
      if (next === last) stop();
    }, 2400);
  });

  show(Number(range.value));
  demo.hidden = false;
  document.querySelector("[data-api-link]").hidden = false;
})();
