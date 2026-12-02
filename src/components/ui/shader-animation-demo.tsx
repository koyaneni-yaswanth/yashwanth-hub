import { ShaderAnimation } from './shader-animation';

export default function DemoOne() {
  return (
    <div className="relative flex h-[650px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0d1014]">
      <ShaderAnimation className="w-full h-full" />
      <span className="absolute pointer-events-none z-10 text-center text-5xl sm:text-7xl leading-none font-display font-semibold tracking-tighter whitespace-pre-wrap text-white">
        Shader Animation
      </span>
    </div>
  );
}
