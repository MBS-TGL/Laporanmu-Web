// Satu implementasi kartu untuk seluruh aplikasi. Admin memakai re-export ini
// supaya impor `../ui` tidak berubah, sementara sumbernya kini di shared.
export { CardList, CardRow } from '../../../shared/components/CardList'
export type { CardField, CardListPagination } from '../../../shared/components/CardList'
