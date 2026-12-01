export interface CinematicPromptSpec {
  chapterId: string;
  title: string;
  filename: string;
  duration: 5 | 10 | 15 | 30;
  resolution: '1080p' | '720p';
  aspect_ratio: '16:9' | '9:16' | '1:1';
  generate_audio: boolean;
  cameraMovement: string;
  lighting: string;
  prompt: string;
}

export const CINEMATIC_PROMPT_LIBRARY: CinematicPromptSpec[] = [
  {
    chapterId: 'hero',
    title: '01 — Engineering Universe Hero',
    filename: 'hero-universe.mp4',
    duration: 10,
    resolution: '1080p',
    aspect_ratio: '16:9',
    generate_audio: false,
    cameraMovement: 'Slow controlled camera dolly-in with subtle parallax',
    lighting: 'Blue-hour obsidian dark with warm amber (#e2a45b) and cyan (#5ce3e8) volumetric rim lights',
    prompt:
      'A breathtaking premium engineering film, a vast dark futuristic engineering environment at blue hour, a beautifully machined central mechanical energy core floating above a reflective obsidian platform, precise metallic components, delicate amber and cyan illumination, subtle atmospheric haze, cinematic volumetric lighting, extremely detailed industrial design, photorealistic materials, sophisticated aerospace commercial cinematography, slow controlled camera dolly-in, elegant parallax, realistic reflections, natural physical motion, restrained composition, no text, no logos, no watermark, widescreen 16:9.',
  },
  {
    chapterId: 'engineering',
    title: '02 — Robotics Laboratory',
    filename: 'robotics-lab.mp4',
    duration: 5,
    resolution: '1080p',
    aspect_ratio: '16:9',
    generate_audio: false,
    cameraMovement: 'Slow lateral camera tracking',
    lighting: 'Restrained studio key light with cyan status indicators and warm amber joint highlights',
    prompt:
      'An ultra-premium cinematic robotics film inside a sophisticated dark engineering laboratory, a precision six-axis industrial robotic arm with articulated mechanical joints and realistic machined metal surfaces, robotic gripper slowly moving through a controlled demonstration, subtle cyan status lights and warm amber highlights, detailed motors, cables and structural components, photorealistic aerospace-grade product cinematography, slow lateral camera tracking, physically plausible motion, dramatic but restrained studio lighting, no text, no logos, no watermark.',
  },
  {
    chapterId: 'energy',
    title: '03 — Pawan Shakti Wind Turbine',
    filename: 'pawan-shakti-wind.mp4',
    duration: 5,
    resolution: '1080p',
    aspect_ratio: '16:9',
    generate_audio: false,
    cameraMovement: 'Subtle low-angle camera orbit',
    lighting: 'Golden-hour rural Indian sunlight with crisp metallic drivetrain speculars',
    prompt:
      'A photorealistic engineering commercial showcasing a compact low-wind-speed wind turbine prototype, carefully designed aerodynamic blades connected to a detailed mechanical gear assembly and compact generator, a natural outdoor rural Indian landscape at golden hour, the turbine begins rotating in a gentle breeze, realistic mechanical motion, beautiful close-up of the drivetrain, premium industrial product cinematography, subtle camera orbit, warm sunlight and detailed metal surfaces, physically credible engineering design, no exaggerated performance claims, no text, no logos, no watermark.',
  },
  {
    chapterId: 'ai',
    title: '04 — JARVIS AI Core',
    filename: 'jarvis-ai-core.mp4',
    duration: 5,
    resolution: '1080p',
    aspect_ratio: '16:9',
    generate_audio: false,
    cameraMovement: 'Slow cinematic camera orbit',
    lighting: 'Dark computational void with restrained cyan and amber volumetric pulses',
    prompt:
      'A sophisticated artificial intelligence visualization inside a dark immersive computational environment, a beautiful central luminous computational core surrounded by delicate neural connections and flowing streams of data, subtle cyan and amber illumination, intricate particles, elegant reflections, realistic volumetric light, slow cinematic camera orbit, premium technology commercial, visually restrained and highly detailed, no text, no logos, no watermark.',
  },
  {
    chapterId: 'research',
    title: '05 — Research Studio',
    filename: 'research-studio.mp4',
    duration: 5,
    resolution: '1080p',
    aspect_ratio: '16:9',
    generate_audio: false,
    cameraMovement: 'Slow macro slider pass',
    lighting: 'Clean controlled laboratory illumination on glass and gold electrode surfaces',
    prompt:
      'A photorealistic scientific research film in a sophisticated electrochemical biosensor laboratory, precision laboratory instruments, electrode samples, measurement equipment, conductive material surfaces, close-up macro cinematography, beautiful controlled laboratory lighting, realistic glass and metallic textures, scientific accuracy, slow cinematic camera movement, premium documentary-style visual storytelling, no invented graphs, no text, no logos, no watermark.',
  },
  {
    chapterId: 'projects',
    title: '06 — Autonomous Rover',
    filename: 'autonomous-rover.mp4',
    duration: 5,
    resolution: '1080p',
    aspect_ratio: '16:9',
    generate_audio: false,
    cameraMovement: 'Cinematic low-angle tracking shot',
    lighting: 'Atmospheric dusk terrain lighting with subtle sensor illumination',
    prompt:
      'A cinematic autonomous robotics film showing a compact four-wheel research rover with a realistic sensor mast, depth camera and LiDAR navigating a carefully designed outdoor testing environment, precise mechanical detailing, natural ground contact, subtle suspension movement, cinematic low-angle tracking shot, beautiful atmospheric lighting, photorealistic industrial design, physically credible robotics, no text, no logos, no watermark.',
  },
  {
    chapterId: 'command',
    title: '07 — Engineering Universe Finale',
    filename: 'closing-constellation.mp4',
    duration: 10,
    resolution: '1080p',
    aspect_ratio: '16:9',
    generate_audio: false,
    cameraMovement: 'Slow wide camera pullback',
    lighting: 'Dramatic dark exhibition hall with reflective obsidian floor',
    prompt:
      'A breathtaking cinematic finale showing a collection of advanced engineering systems in one cohesive dark futuristic environment, robotic arm, compact wind turbine, autonomous rover and intelligent computational core arranged as a beautifully composed engineering exhibition, dramatic but elegant lighting, reflective floor, slow camera pullback revealing the complete environment, premium aerospace brand-film cinematography, realistic materials, extraordinary visual depth, no text, no logos, no watermark.',
  },
];
