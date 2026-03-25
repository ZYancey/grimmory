import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Select} from 'primeng/select';
import {TranslocoDirective, TranslocoService} from '@jsverse/transloco';
import {AppConfigService} from '../../../shared/service/app-config.service';
import {AVAILABLE_LANGS, LANG_LABELS} from '../../../core/config/transloco-loader';
import {LANG_STORAGE_KEY} from '../../../core/config/language-initializer';
import Aura from '../../../shared/layout/component/theme-palette-extend';

type ColorPalette = Record<string, string>;
interface Palette { name: string; palette: ColorPalette; }

@Component({
  selector: 'app-appearance-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appearance-settings.component.html',
  styleUrl: './appearance-settings.component.scss',
  imports: [FormsModule, Select, TranslocoDirective],
})
export class AppearanceSettingsComponent {
  private translocoService = inject(TranslocoService);
  readonly configService = inject(AppConfigService);

  readonly selectedPrimary = computed(() => this.configService.appState().primary);
  readonly selectedSurface = computed(() => this.configService.appState().surface);
  readonly surfaces: Palette[] = this.configService.surfaces as Palette[];

  readonly langOptions = AVAILABLE_LANGS.map(lang => ({
    label: LANG_LABELS[lang] ?? lang,
    value: lang,
  }));

  get activeLang(): string {
    return this.translocoService.getActiveLang();
  }

  readonly primaryColors = computed<Palette[]>(() => {
    const presetPalette = (Aura.primitive ?? {}) as Record<string, ColorPalette>;
    const names = [
      'emerald', 'green', 'lime', 'orange', 'amber', 'yellow',
      'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet',
      'purple', 'fuchsia', 'pink', 'rose', 'red',
      'coralSunset', 'roseBlush', 'melonBlush', 'cottonCandy',
      'apricotSunrise', 'antiqueBronze', 'butteryYellow', 'vanillaCream',
      'citrusMint', 'freshMint', 'sagePearl', 'skyBlue', 'periwinkleCream',
      'pastelRoyalBlue', 'lavenderDream', 'dustyNeutral',
    ];
    return [{name: 'noir', palette: {} as ColorPalette}].concat(
      names.map(name => ({name, palette: presetPalette[name] ?? {}}))
    );
  });

  switchLanguage(lang: string): void {
    this.translocoService.load(lang).subscribe(() => {
      this.translocoService.setActiveLang(lang);
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    });
  }

  updateColor(event: Event, type: 'primary' | 'surface', name: string): void {
    this.configService.appState.update(state => ({...state, [type]: name}));
    event.stopPropagation();
  }
}
