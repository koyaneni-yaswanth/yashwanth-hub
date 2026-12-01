# Higgsfield Asset Manifest

Directory: `public/media/cinematic/`

| Filename | Asset Purpose | Source | License / Rights | Target Resolution | Duration | Aspect Ratio | Compression / Status | Mobile Alternative |
|---|---|---|---|---|---|---|---|---|
| `hero-universe.mp4` | Homepage Hero Loop | Higgsfield MAGI-2 (User Upload Pending) | User-owned | 1920×1080 | 30s | 16:9 | Pending user upload (`-movflags +faststart`, silent) | WebGL Three.js Core + 2D Bento |
| `robotics-lab.mp4` | Robotics Lab Backdrop | Higgsfield MAGI-2 (User Upload Pending) | User-owned | 1920×1080 | 12s | 16:9 | Pending user upload | Three.js 6-DOF Arm |
| `pawan-shakti-wind.mp4` | Pawan Shakti Backdrop | Higgsfield MAGI-2 (User Upload Pending) | User-owned | 1920×1080 | 12s | 16:9 | Pending user upload | Three.js Wind Turbine |
| `jarvis-ai-core.mp4` | JARVIS Core Backdrop | Higgsfield MAGI-2 (User Upload Pending) | User-owned | 1920×1080 | 12s | 16:9 | Pending user upload | Three.js Neural Lattice |
| `research-studio.mp4` | Research Studio Backdrop | Higgsfield MAGI-2 (User Upload Pending) | User-owned | 1920×1080 | 12s | 16:9 | Pending user upload | Three.js / 2D Cards |
| `autonomous-rover.mp4` | Rover / Projects Backdrop | Higgsfield MAGI-2 (User Upload Pending) | User-owned | 1920×1080 | 12s | 16:9 | Pending user upload | Three.js Autonomous Rover |
| `closing-constellation.mp4` | Closing Vista | Higgsfield MAGI-2 (User Upload Pending) | User-owned | 1920×1080 | 15s | 16:9 | Pending user upload | Three.js Constellation |

## Runtime Behavior When Media Files Are Absent
`src/components/common/CinematicMediaBackdrop.tsx` probes/loads the `<video>` lazily and silently hides/falls back to the live Three.js WebGL stage or CSS `#0d1014` gradient without console errors or broken video UI if the `.mp4` has not been uploaded yet.
