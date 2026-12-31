import type { SVGProps } from 'react';
import logo from '../assets/sahaj-spirit.svg';

/** The full Sahaj Spirit logo on its white disc. Size it with a width class. */
export const Emblem = ({ className = '' }: { className?: string }) => (
  <span className={`emblem ${className}`}>
    <img src={logo} alt="Sahaj Spirit, Soulful Alliance of Happiness and Joy" />
  </span>
);

/** The one-line figure from the logo, drawn as strokes so it can draw itself. */
export const Figure = ({ className = '', draw = false, ...svg }: SVGProps<SVGSVGElement> & { draw?: boolean }) => (
  <svg {...svg} viewBox="512 92 582 732" className={`figure ${draw ? 'figure-draw' : ''} ${className}`} aria-hidden="true">
    <path
      pathLength={1}
      strokeWidth="34"
      d="M803.5 718.1C803 716.9 803.6 715.4 803.1 714.1C800 706.9 763.5 685.2 755.2 680.6C710.7 656.3 653.3 620.9 601.2 641.2C547.3 662.2 535.9 731.4 580.7 768.2C611.7 793.6 656.8 787.8 692.2 776.5C730.2 764.4 768.2 746.1 799.7 721.4C814.2 709.9 827.3 696.7 842.6 686.2C860.6 673.9 880.7 664.3 900.3 654.9C948.7 631.7 1015.2 620.6 1044.8 678.2C1066 719.6 1042.2 770 998.1 782.6C950 796.3 894.5 770.2 851.3 750.7C843.2 747 806.9 729.1 803.9 722.2C803.3 721 804 719.4 803.5 718.1Z"
    />
    <path
      pathLength={1}
      strokeWidth="33.6"
      d="M834.4 261.6C917.1 215.6 840.7 94.9 767.2 141.6C751.9 151.3 740.4 167 735.8 184.5C718.4 250.7 783.6 282.1 831.4 306.5C884.1 333.6 929.1 361.5 951 419.7C958.8 440.6 962.8 463.2 961.1 485.6C953.9 577.8 862.8 633.4 776 620.8C729 614 688.7 587.6 653.7 556.8"
    />
    <path
      pathLength={1}
      strokeWidth="12.7"
      d="M652.6 511.8C622.6 513.4 599.2 540.8 607.2 570.7"
    />
  </svg>
);
