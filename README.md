# 🏠 Amani's Cozy Room

My personal portfolio, built as an interactive 3D room. Click on objects around the room to learn more
about me, my skills and my work.

👉 **Live site:** [amanibenaoun.com](https://amanibenaoun.com)

---

## ✨ Features

- 🙋 **About Me**: opens a short introduction, including a cat you can pet.
- 🧰 **Skills**: shows the tools I work with, grouped by area (cloud, IaC, Kubernetes, CI/CD, observability, security, and more).
- 🔗 **GitHub, LinkedIn, Medium**: objects in the room that link to my profiles.
- 🌧️ **Ambient rain**: plays a background rain sound, which you can switch off with the speaker button.


---

## 🧱 Tech Stack

- **[Three.js](https://threejs.org/)**: 3D rendering, camera and controls
- **[GSAP](https://gsap.com/)**: animations and transitions
- **[Vite](https://vite.dev/)**: development server and build
- **[Sass](https://sass-lang.com/)**: styling
- **Blender**: room modelling and texture baking (exported as Draco-compressed glTF)
- **GitHub Actions + GitHub Pages**: automated build and deployment

---

## 🛠️ Getting Started

```bash
npm install      # install dependencies
npm run dev      # start the local dev server
npm run build    # build for production into dist/
npm run preview  # preview the production build
```

## 🚀 Deployment

Every push to `main` is built and deployed to GitHub Pages automatically
(see [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

---

## 🗂️ Project Structure

```
├── index.html          # page markup: welcome screen and modals
├── src/
│   ├── main.js         # scene setup, interactions and animations
│   └── style.scss      # styles
└── public/
    ├── models/         # room model (glTF)
    ├── textures/       # baked room texture
    ├── images/         # frames, wallpapers, emojis and skill logos
    ├── audio/          # ambient rain sound
    └── draco/          # Draco decoder for the compressed model
```

---

## 💡 Inspiration

This project was inspired by [Sooah's Room Folio](https://github.com/andrewwoan/sooahs-room-folio)
by Andrew Woan.

## 🙏 Credits

- Rain sound and cat photos: [Pixabay](https://pixabay.com)
- 3D emojis: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT)
- Flags: [Google Noto Emoji](https://github.com/googlefonts/noto-emoji)
