import cardModal from './CardModal.tsx?raw'
import studentCards from './StudentCards.tsx?raw'
import nisBarcode from './NisBarcode.tsx?raw'

/**
 * Sumber mentah komponen kartu untuk penjaga `cardCss.test.ts`.
 * Dipisah ke berkas sendiri: `react-refresh/only-export-components` menolak
 * file komponen yang juga mengekspor data.
 */
export const CardModalSource = [
  { name: 'CardModal.tsx', source: cardModal },
  { name: 'StudentCards.tsx', source: studentCards },
  { name: 'NisBarcode.tsx', source: nisBarcode },
]
