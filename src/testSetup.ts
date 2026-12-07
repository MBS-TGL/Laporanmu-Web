// Setup global unit test.
//
// Alasan: `waitFor` dari @testing-library/dom berbatas bawaan 1000ms, sedangkan
// merender komponen AntD (modal, tabel, select) di jsdom di bawah beban suite
// paralel bisa lewat 2 detik. Akibatnya test lulus saat dijalankan sendiri tapi
// gagal acak saat suite penuh berjalan (flaky), dengan error "Unable to find an
// element" yang menyesatkan: elemennya muncul, hanya belum saat itu.
//
// Naikkan batas bawaan sekali di sini, bukan tambal per `waitFor` di tiap file:
// masalahnya konstanta waktu, bukan logika test tertentu.
import { configure } from '@testing-library/react'

configure({ asyncUtilTimeout: 5000 })
