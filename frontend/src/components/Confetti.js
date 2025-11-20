// src/components/Confetti.js
// Small confetti function — no external libs required.
// Usage: import { burstConfetti } from './Confetti'; burstConfetti(containerElement);

export function burstConfetti(container = document.body, count = 40) {
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;

  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "confetti";
    // randomize position/direction
    el.style.left = Math.random() * w + "px";
    el.style.top = Math.random() * (h * 0.3) + "px";
    el.style.background = randomColor();
    el.style.transform = `translate3d(0,0,0) rotate(${Math.random() * 360}deg)`;
    el.style.position = 'fixed';
    el.style.width = '10px';
    el.style.height = '18px';
    el.style.zIndex = '9999';
    el.style.opacity = '0.95';
    el.style.borderRadius = '2px';
    el.style.pointerEvents = 'none';
    container.appendChild(el);

    // animation timeline
    const fallDuration = 1200 + Math.random() * 700;
    el.animate(
      [
        { transform: `translateY(0) rotate(${Math.random() * 360}deg)`, opacity: 1 },
        { transform: `translateY(${h + 200}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ],
      {
        duration: fallDuration,
        easing: "cubic-bezier(.2,.8,.2,1)",
      }
    );

    // cleanup
    setTimeout(() => {
      el.remove();
    }, fallDuration + 200);
  }
}

function randomColor() {
  // use palette accents + semantically allowed colors: green/red/yellow
  const colors = ["#607D8B", "#333333", "#FFEBEE", "#4CAF50", "#FF4D4D", "#FFEB3B"];
  return colors[Math.floor(Math.random() * colors.length)];
}
