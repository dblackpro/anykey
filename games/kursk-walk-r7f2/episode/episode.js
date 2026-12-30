export function mountEpisode({changeMode, releaseInput, restorePlayFocus, refresh}) {
  const chooser = document.getElementById('episode-chooser');
  const chooseText = document.getElementById('episode-chooser-text');
  const hud = document.getElementById('episode-hud');
  const detail = document.getElementById('episode-msg');
  const objective = document.getElementById('episode-task');
  const heading = document.getElementById('episode-heading');
  const meters = document.getElementById('episode-meters');
  const prompt = document.getElementById('episode-prompt');
  const start = document.getElementById('episode-start');
  const resume = document.getElementById('episode-resume');
  let state = {mode: 'off'};
  const params = new URLSearchParams(location.search);
  let presented = !params.has('walk-diagnostics') || params.get('mode') === 'episode';
  let result = false;

  function choose(mode) {
    presented = false;
    result = false;
    if (mode === 'resume') restorePlayFocus();
    else changeMode(mode);
    refresh();
  }

  start.addEventListener('click', () => choose('start'));
  resume.addEventListener('click', () => choose('resume'));
  document.getElementById('episode-continue').addEventListener('click', () => choose('walk'));
  document.getElementById('episode-menu-opener').addEventListener('click', () => {
    releaseInput();
    presented = true;
    if (!result) chooseText.textContent = state.mode === 'off' ? 'Выберите, с чего начать.' : 'Эпизод приостановлен.';
    refresh();
  });

  return {
    get mode() { return state.mode; },
    get locked() { return presented || result; },
    get active() { return state.mode !== 'off'; },
    get indoors() { return state.mode === 'module'; },
    display(blocked, playing) {
      const visible = !blocked && this.locked;
      const entering = visible && chooser.hidden;
      chooser.hidden = !visible;
      resume.hidden = !this.active || result;
      start.textContent = this.active ? 'Начать заново' : 'Начать эпизод';
      if (entering) (result ? document.getElementById('episode-continue') : resume.hidden ? start : resume).focus({preventScroll:true});
      hud.hidden = blocked || !playing || !this.active || this.locked;
    },
    update(next) {
      state = next;
      objective.textContent = next.objective ?? '';
      heading.style.transform = `rotate(${next.direction ?? 0}rad)`;
      heading.hidden = !!next.action;
      meters.textContent = next.mode === 'snow' ? `${next.distance} м · тепло ${next.warmth}%` : '';
      if (next.mode === 'module' && next.awake) {
        const collected = Number(next.clock) + Number(next.coat) + Number(next.pack);
        meters.textContent = `${collected}/3 к выходу`;
      }
      prompt.textContent = next.action ? `□ / F · ${next.action}` : '';
      prompt.hidden = !next.action;
      detail.textContent = next.story ?? '';
      detail.hidden = !next.story;
      if (next.mode === 'done') {
        result = true;
        chooseText.textContent = next.story;
      }
      refresh();
    },
    error(message) {
      presented = true;
      chooseText.textContent = message;
      refresh();
    },
  };
}
