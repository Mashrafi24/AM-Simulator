# CommSysLab — Amplitude Modulation Simulator

An interactive, responsive AM learning tool. Adjust the message and carrier, switch modulation schemes, listen to a message tone, and watch the time-domain waveforms and frequency spectra respond.

## Run locally

Open `index.html` in a modern browser. The site is plain HTML, CSS, and JavaScript; it needs no install step, build command, or server.

## Publish with GitHub Pages

1. Create a GitHub repository and upload the files in this folder.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Wait for GitHub Pages to publish the site; the Pages screen will show its URL.

## Controls

- Choose sine, square, triangle, or sawtooth message waveforms.
- Adjust message frequency, carrier frequency, carrier amplitude, and modulation index.
- Explore conventional AM, DSB-SC, SSB, and VSB.
- View live time-domain plots, spectra, bandwidth, power, and efficiency.
- Use **Listen** to play the message tone through your browser.
- Use **Reset** to restore the default simulation.

The spectra are illustrative discrete-line visualizations of the principal frequency components, not a sampled FFT. The SSB and VSB controls provide conceptual signal illustrations; conventional AM and DSB-SC use the standard time-domain modulation equations.

## Project files

- `index.html` — page structure and educational content
- `style.css` — responsive visual design and light theme
- `app.js` — signal equations, canvas charts, controls, and audio
