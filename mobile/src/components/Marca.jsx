import { Image } from 'expo-image';

// Arquivos da identidade visual (SVG). expo-image renderiza SVG no Android, iOS e web.
const arquivos = {
  icone: require('../../assets/icone.svg'),
  iconeBranco: require('../../assets/icone_branco.svg'),
  logo: require('../../assets/logo_horizontal.svg'),
  logoEscuro: require('../../assets/logo_horizontal_escuro.svg'),
};

// Proporção largura/altura de cada arquivo (viewBox).
const proporcao = { icone: 156 / 166, iconeBranco: 156 / 166, logo: 746 / 172, logoEscuro: 746 / 172 };

/**
 * Marca do GeoSocorro.
 * variante: 'icone' | 'iconeBranco' | 'logo' | 'logoEscuro' (logoEscuro = para fundos escuros)
 */
export default function Marca({ variante = 'icone', altura = 32, style }) {
  return (
    <Image
      source={arquivos[variante]}
      style={[{ height: altura, width: altura * proporcao[variante] }, style]}
      contentFit="contain"
      accessibilityLabel="GeoSocorro"
    />
  );
}
