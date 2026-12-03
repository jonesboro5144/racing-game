// Keyboard and pointer input: one job, turning keys into a drive command.
// Arrow keys or WASD drive; Space is the handbrake; P or Escape pauses;
// Enter confirms on the title and results screens. A click or tap does the
// same as Enter, so the game is playable with a mouse too.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys,
    pressed,
    /** The drive command for this frame: throttle, brake and steer, each -1..1. */
    drive() {
      const up = keys.has('ArrowUp') || keys.has('KeyW');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      const handbrake = keys.has('Space');
      return {
        throttle: up ? 1 : 0,
        brake: down || handbrake ? 1 : 0,
        // Positive steer turns right on screen (canvas y is down).
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        handbrake,
      };
    },
    /** True once for a key pressed since the last call: confirm and pause live here. */
    consume(action) {
      if (action === ACTION_CONFIRM) {
        const hit = pressed.has('Enter') || pressed.has('NumpadEnter') || pressed.has('Space');
        if (hit) {
          pressed.delete('Enter');
          pressed.delete('NumpadEnter');
          pressed.delete('Space');
        }
        return hit;
      }
      if (action === ACTION_PAUSE) {
        const hit = pressed.has('KeyP') || pressed.has('Escape');
        if (hit) {
          pressed.delete('KeyP');
          pressed.delete('Escape');
        }
        return hit;
      }
      return false;
    },
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        if (!e.repeat) pressed.add(e.code);
        keys.add(e.code);
      });
      window.addEventListener('keyup', (e) => keys.delete(e.code));
      window.addEventListener('blur', () => keys.clear());
      window.addEventListener('pointerdown', () => {
        pressed.add('Enter');
      });
    },
  };
  return input;
}
