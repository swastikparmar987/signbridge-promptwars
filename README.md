<div align="center">

<img src="docs/assets/banner.jpg" alt="SignBridge: real-time American Sign Language to natural speech, with just a camera" width="100%">

<br>

[![Live app](https://img.shields.io/badge/Live%20app-signbridge--ebon.vercel.app-FF7A1A?style=for-the-badge&logo=vercel&logoColor=white)](https://signbridge-ebon.vercel.app)
[![Demo video](https://img.shields.io/badge/Watch-demo%20video-1B1622?style=for-the-badge&logo=youtube&logoColor=FF7A1A)](https://signbridge-ebon.vercel.app/demo.mp4)

[![CI](https://github.com/swastikparmar987/signbridge-promptwars/actions/workflows/ci.yml/badge.svg)](https://github.com/swastikparmar987/signbridge-promptwars/actions/workflows/ci.yml)
![Signs](https://img.shields.io/badge/ASL%20signs-2%2C731-FF7A1A)
![Top-1](https://img.shields.io/badge/test%20top--1-71.9%25-FF7A1A)
![Latency](https://img.shields.io/badge/latency-~12%20ms-FF7A1A)
![Python](https://img.shields.io/badge/FastAPI-Python%203.11-3776AB?logo=python&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![ONNX](https://img.shields.io/badge/ONNX%20Runtime-INT8-005CED?logo=onnx&logoColor=white)

**Sign in front of any camera. SignBridge recognises your signs and speaks them as natural English.**

</div>

---

## 🎯 Problem Statement

**Track:** Healthcare & Well-Being (PromptWars x Vantix AI · Open Innovation)

An estimated **70 million Deaf people** worldwide (World Federation of the Deaf), including millions in India, use sign language as their first language, yet almost no one around them can understand it. Certified interpreters are scarce and expensive, so everyday moments such as a doctor's appointment, a pharmacy counter, a bank visit or a classroom question become a barrier. Missed or misunderstood information in a clinic is not an inconvenience; it is a health risk.

**SignBridge removes that barrier with nothing more than a laptop or phone camera:**

1. **Sign → speech, in real time.** The camera tracks both hands, an on-device-friendly ONNX model recognises **2,731 ASL signs**, and an LLM (Groq) turns the sign sequence into a natural English sentence that is spoken aloud.
2. **Spell anything.** A fingerspelling mode recognises the alphabet letter by letter for names, medicines and places.
3. **Conversation mode.** Recognition is focused on everyday and healthcare-relevant signs (help, sick, doctor, hospital…) for higher accuracy when it matters.
4. **Teach the people around you.** A 3D dictionary and practice mode let family, staff and caregivers learn signs, so communication works in both directions.
5. **Personal signs.** Users can record their own sign variants, which are matched privately per user.

| Who it helps | How |
|---|---|
| Deaf and hard-of-hearing people | Be understood instantly at clinics, counters and classrooms without waiting for an interpreter |
| Doctors, pharmacists, front-desk staff | Understand patients directly and learn key signs |
| Families and caregivers | Practise and learn ASL with live feedback |

---

## 🧭 Approach & Logic

SignBridge does more than run a fixed classifier. It makes decisions based on the user's context:

| Context | What SignBridge decides |
|---|---|
| **How the user is signing** | Word, Continuous or Fingerspelling mode each use their own model, vocabulary and inference rate (about every 480 ms, 210 ms or 260 ms) |
| **Hand motion** | In Word mode, a sign starts when the hands move. It ends when they drop, hold still or reach a maximum length, and only that sign's frames are classified |
| **Hands in view** | Two hand slots track each hand across frames, so one-handed and two-handed signs both work. A missing hand is zero-filled |
| **Confidence** | A NO_SIGN detector filters out idle movement. Top-5 candidates are shown with confidence, so unsure results are easy to spot |
| **The individual user** | The Custom Sign Learner adds a user's own sign variants from 3 samples without retraining, and a quality check rejects poor samples |
| **Turning signs into a sentence** | ASL grammar rules run first and an LLM is the fallback. Offline text-to-speech then speaks the sentence aloud |

### Assumptions

- The user signs **American Sign Language (ASL)**, mainly within the 2,731 ASL Citizen glosses. ISL and BSL are not covered yet.
- A webcam is available, the lighting is reasonable and the hands are in frame.
- Recognition uses **hand landmarks only**. Facial expressions and body pose, which carry grammar in ASL, are not modelled.
- During live recognition only hand landmarks are sent to the server, never video frames. A modern browser with WebAssembly runs MediaPipe on the user's device.
- The LLM sentence step needs network access. The rule-based grammar path and offline speech work without it.

---

## 🎬 Demo

https://github.com/user-attachments/assets/ab462a25-40fd-4986-89a7-742088f1cf21

<div align="center">

<sub>54-second walkthrough: the story-driven landing page, the three signing modes and the 3D sign dictionary.<br>
Video not playing? <a href="https://signbridge-ebon.vercel.app/demo.mp4">Watch it in your browser</a> · <a href="docs/demo.mp4">download</a>.</sub>

</div>

## 📸 Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/landing-entry.jpg" alt="Entry screen with the SignBridge logo"><br><sub><b>Entry.</b> Choose to watch with sound or in silence.</sub></td>
<td width="50%"><img src="docs/screenshots/landing-silence.jpg" alt="The silence chapter: most of the world was never taught to listen with its eyes"><br><sub><b>The problem.</b> 70M people sign; almost no one around them can read it.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/landing-hello.jpg" alt="Signer's hand signs Hello and light bridges to the listener"><br><sub><b>The bridge.</b> A 3D hand signs <i>Hello</i>; the meaning travels to the listener.</sub></td>
<td><img src="docs/screenshots/landing-love.jpg" alt="Both hands sign I love you"><br><sub><b>Every movement, understood.</b> Shape and motion, not just a pose.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/app-modes.jpg" alt="Mode picker: Words, Continuous, Fingerspelling"><br><sub><b>Three ways to sign.</b> Single words, whole sentences, or letter by letter.</sub></td>
<td><img src="docs/screenshots/dictionary-3d.jpg" alt="3D sign dictionary showing FRIEND"><br><sub><b>3D dictionary.</b> Learn any of 2,731 signs from an animated hand, then practise on camera.</sub></td>
</tr>
</table>

## 🧭 How It Works

```mermaid
flowchart LR
    A["📷 Camera<br/>any webcam"] --> B["✋ MediaPipe Hands<br/>in the browser<br/>21 points × 2 hands"]
    B --> C["📐 Kinematic encoder<br/>476 features per frame<br/>(shape, motion, hand-to-hand)"]
    C --> D(["🧠 Ensemble V2<br/>Conformer + Pyramid BiGRU<br/>ONNX INT8"])
    D -->|NO_SIGN gate| E["🔤 Glosses<br/>HELLO · HOW · YOU"]
    E --> F["💬 Groq LLM<br/>ASL grammar → English"]
    F --> G["🔊 Speech + captions<br/>“Hello, how are you?”"]
    style D fill:#FF7A1A,stroke:#FF7A1A,color:#fff
```

<details>
<summary><b>Deployment architecture</b></summary>

```mermaid
flowchart TB
    subgraph Browser["User's browser"]
        UI["Next.js studio<br/>landing · live · dictionary · practice"]
        MP["MediaPipe Hands (WASM)<br/>runs on the device"]
    end
    subgraph Vercel["Vercel"]
        FE["Next.js frontend<br/>proxies /api/*"]
    end
    subgraph Render["Render (Docker)"]
        API["FastAPI backend<br/>validated, size-bounded endpoints"]
        ORT["ONNX Runtime<br/>Ensemble V2 INT8"]
        FS["Fingerspelling MLP"]
    end
    HF[("Hugging Face Hub<br/>model weights")]
    GROQ["Groq API<br/>sentence generation"]
    UI --> MP
    MP -- "landmarks (JSON)" --> FE --> API
    API --> ORT
    API --> FS
    API --> GROQ
    HF -. "downloaded at build" .-> ORT
```

During live signing only hand **landmarks** (numbers) are sent to the server; the camera feed is never streamed. Video files are uploaded only when you choose Video Analysis.

</details>

---

## 🤟 What Is SignBridge?

SignBridge is a real-time **American Sign Language (ASL)** recognition system and interactive learning tool. It tracks hand landmarks via MediaPipe, turns them into **476 kinematic features per frame**, classifies **2,731 ASL glosses** with an ensemble of a **Conformer** and a **Pyramid BiGRU** (both with sub-center ArcFace heads and a NO_SIGN detector), and serves everything through a **FastAPI** backend and a **Next.js** studio.

On the full **ASL Citizen test set (32,941 clips from 11 signers never seen in training)**, the deployed model, **Ensemble V2**, reaches **71.89% Top-1** and **90.38% Top-5** accuracy in about **12 ms per window**. That is up from 34.84% Top-1 for the first GRU baseline, across 17 recorded experiments.

---

## 📖 Table of Contents

- [🎯 Problem Statement](#-problem-statement)
- [🧭 Approach & Logic](#-approach--logic)
- [🎬 Demo](#-demo)
- [📸 Screenshots](#-screenshots)
- [🧭 How It Works](#-how-it-works)
- [🧪 Testing](#-testing)
- [🔒 Security](#-security)
- [♿ Accessibility](#-accessibility)
- [🚀 Quick Start](#-quick-start)
- [✨ Features](#-features)
- [🧠 Model Architecture](#-model-architecture)
- [📊 Benchmark Results](#-benchmark-results)
- [🌐 REST API](#-rest-api)
- [💻 CLI Tools](#-cli-tools)
- [📂 Project Structure](#-project-structure)

---

## 🚀 Quick Start

```bash
git clone https://github.com/swastikparmar987/signbridge-promptwars.git
cd signbridge-promptwars

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Terminal 1 — FastAPI backend (port 8001)
PYTHONPATH=. python -m uvicorn signbridge.web.app:app --host 127.0.0.1 --port 8001

# Terminal 2 — Next.js frontend (port 3000)
cd signbridge-web
npm install
# MediaPipe Hands runtime is not committed (repo size limit); fetch it once:
mkdir -p public/mediapipe/hands && (cd /tmp && npm pack @mediapipe/hands@0.4.1675469240 && tar xzf mediapipe-hands-*.tgz) && cp /tmp/package/*.{js,wasm,data,tflite,binarypb} public/mediapipe/hands/
npm run dev
```

👉 Then open [http://localhost:3000](http://localhost:3000) in your browser. The landing page is at `/` and the app is at `/app`.
The frontend proxies `/api/*` to the backend on port 8001 (override with `SIGNBRIDGE_API_URL`).

> **🖥️ System requirements**: Python 3.10+. CPU-only inference works out of the box; Apple Silicon uses Metal (`mps`) automatically; NVIDIA GPUs use CUDA if PyTorch with cuDNN is installed.

---

## ✨ Features

| Capability | Details |
|---|---|
| 🎥 **Live webcam recognition** | 32-frame rolling buffer with ~12 ms ensemble inference (ONNX, Apple M2 Pro) |
| 🔁 **Continuous signing & fingerspelling** | Motion-based sign segmentation and a CTC fingerspelling model |
| 🙌 **Custom Sign Learner** | Teach a new sign from 3 samples, no retraining |
| 🗣️ **Translation & speech** | Gloss → English (ASL grammar rules + LLM fallback chain) and offline Kokoro TTS |
| 📁 **Video file inference** | Upload `.mp4`, `.mov`, or `.webm` for offline analysis |
| 📚 **Interactive learning** | 2,731 glosses with demonstration videos and guided practice mode |
| 🛠️ **Diagnostic overlay** | Press `D` to toggle live telemetry (hand tracking, buffer health, API latency) |
| 🎯 **Confidence ranking** | Top-1 and ranked Top-5 predictions with per-gloss confidence bars |
| 🔌 **REST API** | JSON and multipart endpoints for sequence, video, and cache prediction |

---

## 🧠 Model Architecture

The recognition pipeline extracts **21 3D landmarks per hand** (42 keypoints x 3 coordinates = 126 values per frame) in the browser, stabilizes and normalizes them, expands them into **476 kinematic features per frame**, and classifies a 32-frame window with a two-model ensemble.

```
🎥 Webcam Feed
    │
    ▼
📷 MediaPipe Hands (in the browser) ──► 42 Landmarks x 3D
    │
    ▼
🔄 Rolling 32-Frame Window  (shape: 32 x 42 x 3)
    │
    ▼
🎯 Hand-slot stabilization, wrist centering, palm-scale normalization
    │
    ▼
📐 476-D kinematic features (coordinates, velocities, bone directions,
   joint flexion, distances, palm normals, inter-hand and wrist motion)
    │
    ├──► 🧠 SignConformer (exp16)      ─┐
    └──► 🧠 SignPyramidBiGRU (exp17)   ─┴─► weighted blend (0.55 / 0.45, T = 1.15)
    │
    ▼
🚦 NO_SIGN gate (OOD head + motion statistics)
    │
    ▼
📊 Ranked Gloss Predictions (Top-1 / Top-5) ──► English sentence ──► speech
```

### 🏗️ Production Model: Ensemble V2 (`trained_models/full_2731/ensemble_v2`)

| Parameter | SignConformer (exp16) | SignPyramidBiGRU (exp17) |
|---|---|---|
| 📐 Input shape | `[32, 476]` | `[32, 476]` |
| 🧠 Encoder | 4 Conformer blocks, 6 heads, width 384 | 3 residual BiGRU layers, hidden 320 |
| 👁️ Pooling | Masked mean + max + attention → 512-D embedding | same |
| 🎯 Head | Sub-center ArcFace (2,731 classes, 2 centres, s = 32, m = 0.30) + OOD head | same |
| 🔢 Parameters | 14.04 M | 11.20 M |
| ⚖️ Ensemble weight | 0.55 | 0.45 |

Both models are exported to ONNX (FP32 and INT8), so the production backend runs **without PyTorch** in a 512 MB container. The predictor is selected automatically when `SIGNBRIDGE_USE_ONNX=1` is set or PyTorch is absent.

### ⚙️ Training Configuration

| Setting | exp16 Conformer | exp17 Pyramid BiGRU |
|---|---|---|
| 🔧 Optimizer | AdamW, warm-up + cosine decay | AdamW, warm-up + cosine decay |
| 📈 Peak / min learning rate | 1.1e-3 / 2e-5 | 1.3e-3 / 2e-5 |
| 📦 Epochs / batch size | 38 / 256 | 30 / 256 |
| 📉 Loss | ArcFace + label smoothing 0.08 + OOD BCE (0.35) | same + distillation from exp16 (0.35, T = 2.0) |
| 🧹 Regularization | Dropout 0.2, DropPath 0.08, EMA 0.995 | Dropout 0.25, DropPath 0.08, EMA 0.995 |
| 🎲 Augmentation | Mirroring, skeleton warp, rotation/scale/offset, hold extension, time masking, 32 synthetic NO_SIGN negatives per batch | same |
| ⏱️ Training time (Apple M2 Pro, MPS) | 1.13 h | 0.61 h |

---

## 📊 Benchmark Results

All numbers below are on the official ASL Citizen test split (**32,941 clips, 2,731 glosses, 11 signers never seen in training or validation**). Model selection, ensemble weights, temperatures and the NO_SIGN threshold were chosen on the validation split only.

### 🚢 Production Model: Ensemble V2 (exp16 + exp17)

| Metric | exp16 Conformer | exp17 Pyramid BiGRU | **Ensemble V2 (deployed)** |
|---|---|---|---|
| 🎯 Test Top-1 | 70.66% | 69.43% | **71.89%** |
| 📊 Test Top-3 | 85.80% | 85.53% | **87.01%** |
| 🎯 Test Top-5 | 89.27% | 89.22% | **90.38%** |
| 📈 Macro F1 | 70.03% | 68.67% | **71.21%** |
| ✅ Validation Top-1 / Top-5 | 77.36% / 93.36% | 76.52% / 93.54% | 78.53% / 94.24% |
| 🪞 Mirrored input, Top-1 | 71.40% | 69.30% | 72.25% |
| ✂️ 20% frames dropped, Top-1 | 71.65% | 70.65% | 72.75% |
| 🚦 NO_SIGN AUROC | 0.99984 | 0.99952 | 0.99981 |
| ⚡ Latency per 32-frame window | — | — | 11.87 ms mean (ONNX, M2 Pro) |

Per-signer Top-1 ranges from 61.8% to 84.8% (Top-5: 84.3% to 97.7%). On 100 resting-hand streams the system produced zero false glosses.

### 📈 2731-Class Experiment Series (ASL Citizen test split)

| Experiment | Model | Test Top-1 | Test Top-3 | Test Top-5 | Macro F1 |
|---|---|---|---|---|---|
| Baseline | GRUClassifier (126-D coordinates) | 34.84% | — | 61.54% | — |
| exp1_augmented_finetune | GRUClassifier | 36.56% | 55.69% | 63.21% | 36.36% |
| exp2_bigru_attention_pooling | BiGRU + attention pooling | 47.47% | 65.90% | 72.32% | 47.25% |
| exp3_velocity | BiGRU + attention pooling | 45.69% | 65.05% | 71.62% | 45.41% |
| exp4_masked_temporal | Masked BiGRU | 43.05% | 61.98% | 68.89% | 42.91% |
| exp5_label_smoothing_cosine | BiGRU + attention pooling | 48.62% | 66.92% | 72.89% | 48.43% |
| exp6_class_balanced | BiGRU + attention pooling | 48.91% | 66.96% | 72.75% | 48.65% |
| exp7_arcface | BiGRU + ArcFace | 49.75% | 68.40% | 74.35% | 49.82% |
| exp8_domain_augmented | BiGRU + ArcFace | 49.20% | 68.50% | 74.72% | 49.07% |
| exp9_true_arcface | BiGRU + ArcFace | 51.09% | 69.92% | 75.97% | 50.41% |
| exp11_adapter_velocity | Adapter + BiGRU-ArcFace | 51.24% | 70.18% | 76.16% | 50.56% |
| exp12_stgcn | ST-GCN + ArcFace | 31.91% | 49.12% | 56.34% | 30.35% |
| exp13_arcface035_skeletonwarp | Adapter + BiGRU-ArcFace | 51.41% | 70.06% | 76.33% | 50.26% |
| exp14c_combined | Adapter + BiGRU-ArcFace (261-D) | 52.70% | 71.41% | 77.46% | 51.87% |
| exp17_pyramid_bigru | SignPyramidBiGRU (476-D) | 69.43% | 85.53% | 89.22% | 68.67% |
| exp16_kinematic_conformer | SignConformer (476-D) | 70.66% | 85.80% | 89.27% | 70.03% |
| **Ensemble V2 (deployed)** | **exp16 + exp17** | **71.89%** | **87.01%** | **90.38%** | **71.21%** |

### 📐 Benchmark Progression

<img src="docs/assets/benchmark-progression.png" alt="Test Top-1 accuracy rising from 34.8% (GRU baseline) to 71.9% (Ensemble V2) across 16 experiments" width="100%">

The biggest single jump (**52.70% → 70.66%**) came from replacing raw coordinates with 476-D kinematic features, together with a Conformer encoder and sub-center ArcFace. Describing the hand better mattered far more than further classifier tuning.

> The older exp5 BiGRU checkpoint (48.62% Top-1) is still kept at `trained_models/production/best_model.pth` as a PyTorch fallback, but the app routes the default model to Ensemble V2.

### 🔤 50-Class Subset Evaluation

For the 50-sign demo subset, results are substantially higher due to reduced class ambiguity:

| Experiment | Top-1 | Top-3 | Top-5 | Samples |
|---|---|---|---|---|
| exp1_scratch (from scratch) | 87.05% | 95.41% | 96.07% | 610 |
| exp2_finetune (pretrained head) | 94.59% | 98.52% | 99.34% | 610 |
| exp3_augmented (+ augmentation) | 95.08% | 98.36% | 99.34% | 610 |

Transfer learning from the 2,731-class checkpoint yields a **+7.5 pp** Top-1 improvement over training from scratch on the 50-class subset.

### 🔍 Notable Patterns

- **Top-confusion pairs** for the deployed ensemble (e.g., `ART`↔`DRAW`, `RAZOR1`↔`SHAVE5`, `LIVE1`↔`ADDRESS`, `OR`↔`THEN`) are noun/verb pairs or signs that differ mainly in location or facial expression, which a hands-only model cannot fully see.
- **Best-class examples** (e.g., `ZEBRA`, `WORKSHOP`, `YAWN2`, `PARANOID`) are consistently near or at 100% accuracy, indicating the model excels on distinctive gestures.
- **Velocity features** (exp3) did not improve over the attention-pooling baseline, suggesting temporal dynamics are less discriminative than spatial handshape for this dataset.

---

## 🌐 REST API

| Method | Route | Description |
|:---:|---|---|
| `GET` | `/api/health` | Server status, accelerator device, class count |
| `POST` | `/api/predict/sequence` | Predict from JSON `{"sequence": [[[x,y,z],...]]}` shape `(32, 42, 3)` |
| `POST` | `/api/predict/video` | Multipart video upload (`.mp4`, `.mov`, `.webm`) |
| `GET` | `/api/vocabulary` | Paginated glossary with search filtering |
| `GET` | `/api/demonstration/{gloss}` | Demo video metadata for a specific gloss |
| `GET` | `/api/teach-me` | Random gloss recommendation for practice |

---

## 💻 CLI Tools

```bash
# 🔍 Run the full forensic verification suite (reproduces the numbers above)
PYTHONPATH=. python -m signbridge.inference.verify_pipeline

# 🎬 Predict from a video file
PYTHONPATH=. python -m signbridge.inference.predict_video --video path/to/sample.mp4

# 📦 Predict from a cached .npy landmark sequence
PYTHONPATH=. python -m signbridge.inference.predict_cache --index 339
```

The verification suite checks:
1. ✅ Model checkpoint loads correctly and class count matches (2,731)
2. ✅ Class mapping parity between the checkpoint and the ASL Citizen test split
3. ✅ Golden-sample parity on four reference indices
4. ✅ Exact reproduction of Top-1 (34.84%) and Top-5 (61.54%) accuracy on the original baseline model

---

## 📂 Project Structure

```
signbridge/
├── signbridge/
│   ├── preprocessing/      # 📷 Landmarks, normalization, 476-D kinematic features
│   ├── models/, training/  # 🧠 Conformer, Pyramid BiGRU, ArcFace, training loop
│   ├── inference/          # 🔮 PyTorch & ONNX ensemble predictors, NO_SIGN gate, verification
│   ├── continuous/         # 🔁 Stroke segmenter and decoder for continuous signing
│   ├── fingerspelling/     # 🔤 CTC fingerspelling engine
│   ├── personalization/    # 🙌 Custom Sign Learner
│   ├── language/, tts/     # 🗣️ Gloss → English and text-to-speech
│   └── web/                # 🌐 FastAPI backend
│       ├── app.py          #    app wiring: middleware, static files, routers
│       ├── routes/         #    system · learn · recognition · language · personalization
│       ├── runtime.py      #    loaded models, dataset index, service singletons
│       ├── inference.py    #    prediction, personalization and translation helpers
│       ├── schemas.py      #    validated request bodies
│       ├── security.py     #    security headers and rate limiting
│       └── config.py       #    paths, limits, model locations
├── signbridge-web/                 # 💻 Next.js studio frontend
│   ├── app/                        #    routes (the studio lives at /app)
│   ├── components/                 #    views, studio panels, custom-sign wizard, 3D dictionary
│   ├── lib/                        #    pure, unit-tested logic (recognition, custom signs, profile)
│   └── tests/                      #    node:test unit tests
├── trained_models/
│   ├── best_gru_normalized.pth     # 📊 Original baseline (34.84% Top-1)
│   ├── production/                 # 🛟 Legacy exp5 fallback checkpoint (48.62% Top-1)
│   ├── demo_50/                    # 🔤 50-class subset experiments
│   └── full_2731/                  # 📈 2731-class experiments + ensemble_v2 (deployed, 71.89% Top-1)
├── dataset/                        # 🗂️ ASL Citizen dataset (not in repo, ~46 GB)
├── docs/                           # 📖 Documentation and reference materials
├── requirements.txt
└── README.md
```

---

## 🧪 Testing

```bash
# Backend: lint, format check, then tests with coverage (settings in pyproject.toml)
ruff check signbridge tests scripts && ruff format --check signbridge tests scripts
PYTHONPATH=. pytest --cov=signbridge

# Frontend: lint with strict accessibility rules, unit tests, production build
cd signbridge-web && npx tsc --noEmit && npm run lint && npm run test:coverage && npm run build
```

| Suite | What it covers | Result |
|---|---|---|
| Backend, fresh clone / CI | API endpoints (fake predictor), validation, security headers, rate limiting, preprocessing and 476-D features, ASL grammar, continuous decoding, speech fallback, personalization storage and matching, model loading and warm-up | **201 passed**, 24 skipped (need model weights or the dataset) |
| Backend, with weights and dataset | Everything above plus the real ONNX/PyTorch ensemble, pipeline parity and Kokoro speech | **225 passed** |
| Frontend | Recognition logic (hand-slot tracking, word-stroke segmentation, confidence formatting), custom-sign helpers and API response parsing, camera errors, hand drawing, profile helpers, frame resampling, camera stream, 3D hand-rig maths | **122 passed**, 97.2% line coverage of `lib/` |
| Lint (web) | ESLint with Next.js and strict `jsx-a11y` rules | **0 errors, 0 warnings** |
| Lint (Python) | `ruff check` (pyflakes, bugbear, pyupgrade, import order, simplify) and `ruff format` | **all checks passed** |

- **CI:** every push runs all of the above on GitHub Actions (`.github/workflows/ci.yml`).
- **Weight-free by design:** model weights are not in git, so tests that need real checkpoints are skipped with a clear reason in a fresh clone (`tests/conftest.py`).
- **Coverage** is measured on the code that serves the live app (offline training scripts are excluded in `pyproject.toml`).

## 🔒 Security

- **No secrets in the repository.** `GROQ_API_KEY` is read from the environment and set as a secret on the host; `.env` is git-ignored.
- **Locked-down CORS:** an explicit origin allow-list (overridable with `SIGNBRIDGE_CORS_ORIGINS`) and no credentialed cross-origin requests.
- **Security headers** on every API and web response (`nosniff`, frame denial, referrer policy, permissions policy, HSTS on the web app; a `default-src 'none'` CSP on the API).
- **Rate limiting:** per-client sliding-window limits on the expensive endpoints (LLM translation, speech, video analysis), returning `429` with `Retry-After` (`signbridge/web/security.py`).
- **Validated inputs:** every request body is a typed Pydantic model with bounded sizes (frames, glosses, text length, `top_k`), enum-checked vocabularies, and a strict pattern for user IDs and voice names.
- **Safe uploads:** allowed video extensions only, a 50 MB streaming size cap, and temp files that never use the client-supplied filename.
- **No internal details in errors:** failures are logged server-side and the client receives a generic message, never a stack trace.

## ♿ Accessibility

SignBridge is an accessibility product, and the interface follows the same standard:

- Enforced in CI: the strict `jsx-a11y` ESLint rule set runs on every push with zero findings.
- A "Skip to main content" link, `main` landmarks on every screen, and ARIA labels on icon-only controls.
- Recognised signs, translations and fingerspelled text are announced to screen readers through `aria-live` regions.
- Labelled form fields, and keyboard-operable upload and 3D hand-guide controls.
- Full keyboard use: the spacebar switches modes, and toggles and dialogs are reachable and operable without a mouse.
- Spoken output (Kokoro / browser TTS) alongside on-screen captions, plus a silent mode.
- High-contrast dark theme with large type for recognised signs and translations.

---

## 🛠️ Development & Deployment

**🌐 Live app:** https://signbridge-ebon.vercel.app (landing page at `/`, studio at `/app`)

| Part | Host | Config |
|---|---|---|
| Next.js frontend (`signbridge-web/`) | Vercel | Root directory `signbridge-web`; env `SIGNBRIDGE_API_URL` = backend URL (proxies `/api/*`) |
| FastAPI backend (`signbridge/`) | Render (Docker) | `render.yaml` + `Dockerfile.render`: torch-free ONNX Runtime, INT8 Ensemble V2 |

**Model weights are not stored in git** so the repository stays small. `Dockerfile.render` downloads the ONNX ensemble, exemplars and
fingerspelling weights from the Hugging Face model repo [`paparoach2/signbridge-models`](https://huggingface.co/paparoach2/signbridge-models)
at build time. Set `GROQ_API_KEY` as a secret on the backend host.

An all-in-one container (backend + frontend) is also provided in `Dockerfile` with `scripts/deploy_cloud_run.sh` for Google Cloud Run.

---

<div align="center">

Contributions, bug reports, and feature requests are welcome.

<a href="https://github.com/swastikparmar987/signbridge-promptwars/stargazers"><img src="https://img.shields.io/github/stars/swastikparmar987/signbridge-promptwars?label=Stars"></a>
<a href="https://github.com/swastikparmar987/signbridge-promptwars/network"><img src="https://img.shields.io/github/forks/swastikparmar987/signbridge-promptwars?label=Forks"></a>

</div>

---

