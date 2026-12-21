'use client';

import {
  type IconProps,
  IconWrapper,
  getVariants,
  useAnimateIconContext,
} from '@animate-ui/react/icons';
import { type Variants, motion } from 'motion/react';
import { glyphs } from './animated-icon-glyphs';
import { learningGlyphs } from './learning-icon-glyphs';

type ProjectIconProps = IconProps<'default'>;
type GlyphNode = readonly [
  tag: 'path' | 'circle' | 'rect' | 'line',
  attributes: Readonly<Record<string, string>>,
];

function projectIcon(nodes: readonly GlyphNode[], gesture: Variants) {
  const animations = {
    default: {
      group: gesture,
      ...Object.fromEntries(nodes.map((_, index) => ['stroke' + index, {}])),
    },
  };
  function Glyph({ size, ...props }: ProjectIconProps) {
    const { controls } = useAnimateIconContext();
    const variants = getVariants(animations);
    return (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
      >
        <motion.g variants={variants.group} initial="initial" animate={controls}>
          {nodes.map(([tag, attributes], index) => {
            const Piece = motion[tag];
            const { key, ...geometry } = attributes;
            return (
              <Piece
                key={key}
                {...geometry}
                variants={variants['stroke' + index]}
                initial="initial"
                animate={controls}
              />
            );
          })}
        </motion.g>
      </motion.svg>
    );
  }
  return wrapGlyph(Glyph);
}
function wrapGlyph(Glyph: React.ComponentType<ProjectIconProps>) {
  return function ProjectIcon(props: ProjectIconProps) {
    return <IconWrapper icon={Glyph} {...props} />;
  };
}

const acknowledge: Variants = {
  initial: { rotate: 0 },
  animate: { rotate: [0, -5, 5, 0], transition: { duration: 0.5, ease: 'easeInOut' } },
};
const pulse: Variants = {
  initial: { scale: 1 },
  animate: { scale: [1, 1.08, 1], transition: { duration: 0.45, ease: 'easeInOut' } },
};
const travel: Variants = {
  initial: { x: 0 },
  animate: { x: [0, 1.5, 0], transition: { duration: 0.45, ease: 'easeInOut' } },
};

export const Brain = /* @__PURE__ */ projectIcon(glyphs.Brain, pulse);
export const Calculator = /* @__PURE__ */ projectIcon(glyphs.Calculator, pulse);
export const Car = /* @__PURE__ */ projectIcon(glyphs.Car, travel);
export const Cat = /* @__PURE__ */ projectIcon(glyphs.Cat, acknowledge);
export const Dog = /* @__PURE__ */ projectIcon(glyphs.Dog, acknowledge);
export const ImagePlus = /* @__PURE__ */ projectIcon(glyphs.ImagePlus, pulse);
export const Square = /* @__PURE__ */ projectIcon(glyphs.Square, pulse);
export const SwitchCamera = /* @__PURE__ */ projectIcon(glyphs.SwitchCamera, acknowledge);
export const VideoOff = /* @__PURE__ */ projectIcon(glyphs.VideoOff, pulse);
export const BrickWall = /* @__PURE__ */ projectIcon(learningGlyphs.BrickWall, pulse);
export const CircleDot = /* @__PURE__ */ projectIcon(learningGlyphs.CircleDot, pulse);
export const Gem = /* @__PURE__ */ projectIcon(learningGlyphs.Gem, pulse);
export const GitFork = /* @__PURE__ */ projectIcon(learningGlyphs.GitFork, pulse);
export const Move = /* @__PURE__ */ projectIcon(learningGlyphs.Move, travel);
export const Repeat2 = /* @__PURE__ */ projectIcon(learningGlyphs.Repeat2, travel);
export const Scan = /* @__PURE__ */ projectIcon(learningGlyphs.Scan, pulse);
export const Variable = /* @__PURE__ */ projectIcon(learningGlyphs.Variable, pulse);
export const Eraser = /* @__PURE__ */ projectIcon(learningGlyphs.Eraser, acknowledge);
export const Map = /* @__PURE__ */ projectIcon(learningGlyphs.Map, pulse);
export const Maximize2 = /* @__PURE__ */ projectIcon(learningGlyphs.Maximize2, pulse);
export const Columns2 = /* @__PURE__ */ projectIcon(learningGlyphs.Columns2, pulse);
export const TableProperties = /* @__PURE__ */ projectIcon(learningGlyphs.TableProperties, pulse);
export const StepForward = /* @__PURE__ */ projectIcon(learningGlyphs.StepForward, travel);
