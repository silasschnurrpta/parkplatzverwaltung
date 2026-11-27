import { Component, Input } from '@angular/core';

/**
 * Wortmarke der PTA, als unveraendertes Pfadmaterial.
 * fill="currentColor": Die Farbe wird ausschliesslich ueber CSS `color` gesteuert,
 * das SVG selbst wird nie neu eingefaerbt oder verzerrt.
 */
@Component({
  selector: 'app-pta-logo',
  template: `
    <svg
      class="ci-logo"
      [class.ci-logo--invert]="invert"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 3409 1950"
      fill="currentColor"
      role="img"
      aria-label="PTA"
    >
      <path
        d="M681 1950 L-0.3 1950 L-0.3 1268 L194 1268 L194 1755.7 L681 1755.7 L681 1950 Z"
      />
      <path
        d="M3409 682.3 L3214.7 682.3 L3214.7 194.7 L2727.7 194.7 L2727.7 0.3 L3409 0.3 L3409 682.3 Z"
      />
      <path
        d="M1243 883.7 C1243 731.7 1146 581.7 945.7 581.7 C583.7 581.7 583.7 581.7 583.7 581.7 C583.7 1365.3 583.7 1365.3 583.7 1365.3 C774 1365.3 774 1365.3 774 1365.3 C774 1187.7 774 1187.7 774 1187.7 C944.3 1187.7 944.3 1187.7 944.3 1187.7 C1145 1187.7 1243 1038 1243 883.7 Z M1051.7 883.7 C1051.7 969 999.7 1013.7 923.7 1013.7 C774 1013.7 774 1013.7 774 1013.7 C774 757 774 757 774 757 C923.7 757 923.7 757 923.7 757 C999.7 758 1051.7 799.3 1051.7 883.7 Z"
      />
      <path
        d="M3001.3 1365.3 L2664.7 581.7 L2454 581.7 L2118.7 1365.3 L2319 1365.3 L2371 1243 L2749 1243 L2799.7 1365.3 L3001.3 1365.3 L3001.3 1365.3 Z M2683.3 1088.7 L2436.7 1088.7 L2561 796 L2683.3 1088.7 L2683.3 1088.7 Z"
      />
      <path
        d="M1641.3 581.7 L1641.3 757 L1641.3 1365.3 L1832.7 1365.3 L1832.7 757 L2110.3 757 L2110.3 581.7 L1641.3 581.7 Z"
      />
      <path d="M1532 581.7 L1363.7 581.7 L1363.7 757 L1532 757 L1532 581.7 Z" />
    </svg>
  `,
})
export class PtaLogoComponent {
  @Input() invert = false;
}
