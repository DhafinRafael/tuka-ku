(function initTukakuNotificationSystem() {
    const KEY_NOTIF = "tukaku_notifikasi";
    const KEY_SALDO = "tukaku_saldo_tukapay";
    const KEY_SALDO_TERCATAT = "tukaku_notif_last_saldo";
    const KEY_JEJAK_SYNC = "tukaku_notif_synced_keys";
    const KEY_SCAN_HASH = "tukaku_notif_last_scan_hash";
    const CHANNEL_NAME = "tukaku_notif_channel";

    let broadcastChannel = null;
    try {
        if ("BroadcastChannel" in window) {
            broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
        }
    } catch (_) {}

    function escapeHTML(teks) {
        return String(teks ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function parseAngkaAman(val) {
        if (typeof val === "number") return Number.isFinite(val) ? val : 0;
        if (val === null || val === undefined) return 0;
        const dibersihkan = String(val).replace(/[^\d.-]/g, "");
        const num = Number(dibersihkan);
        return Number.isFinite(num) ? num : 0;
    }

    function formatRupiah(angka) {
        return "Rp " + parseAngkaAman(angka).toLocaleString("id-ID");
    }

    function waktuSekarang() {
        const now = new Date();
        return (
            now.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) +
            " • " +
            now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
        );
    }

    function ambilSemuaNotif() {
        try {
            const data = JSON.parse(localStorage.getItem(KEY_NOTIF) || "[]");
            if (!Array.isArray(data)) return [];
            return data.filter((item) => item && !String(item.id || "").startsWith("NTF-SAMPLE-"));
        } catch (_) {
            return [];
        }
    }

    function simpanSemuaNotif(daftar, siarkan = true) {
        try {
            localStorage.setItem(KEY_NOTIF, JSON.stringify(daftar));
        } catch (_) {}
        perbaruiBadgeLonceng();

        if (siarkan && broadcastChannel) {
            try {
                broadcastChannel.postMessage({ type: "notif-updated" });
            } catch (_) {}
        }
    }

    function ambilJejakSync() {
        try {
            const arr = JSON.parse(localStorage.getItem(KEY_JEJAK_SYNC) || "[]");
            return Array.isArray(arr) ? arr : [];
        } catch (_) {
            return [];
        }
    }

    function simpanJejakSync(arr) {
        try {
            localStorage.setItem(KEY_JEJAK_SYNC, JSON.stringify(arr.slice(-300)));
        } catch (_) {}
    }

    function mintaIzinNotifikasiHP() {
        if ("Notification" in window && Notification.permission === "default") {
            return Notification.requestPermission().catch(() => "denied");
        }
        return Promise.resolve("Notification" in window ? Notification.permission : "denied");
    }

    function tampilkanNotifikasiHP(judul, isiPesan) {
        if (!("Notification" in window)) return;
        if (Notification.permission === "granted") {
            try {
                new Notification(judul, {
                    body: isiPesan,
                    vibrate: [180, 90, 180]
                });
            } catch (_) {}
        }
    }

    function tampilkanBannerAnimasi(judul, isiPesan) {
        if (!document.body) return;

        let styleEl = document.getElementById("tukaku_notif_anim_style");
        if (!styleEl) {
            styleEl = document.createElement("style");
            styleEl.id = "tukaku_notif_anim_style";
            styleEl.textContent = `
                @keyframes tukakuSlideDown {
                    0% { opacity: 0; transform: translate(-50%, -24px) scale(0.95); }
                    70% { opacity: 1; transform: translate(-50%, 4px) scale(1.01); }
                    100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
                }
                @keyframes tukakuBellRing {
                    0%, 100% { transform: rotate(0deg); }
                    20% { transform: rotate(18deg); }
                    40% { transform: rotate(-16deg); }
                    60% { transform: rotate(12deg); }
                    80% { transform: rotate(-10deg); }
                }
                .tukaku-toast-notif {
                    position: fixed;
                    top: 16px;
                    left: 50%;
                    transform: translateX(-50%);
                    box-sizing: border-box;
                    width: calc(100% - 40px);
                    max-width: 320px;
                    background: #1c1c1c;
                    color: #ffffff;
                    border-left: 5px solid #FFF23D;
                    border-radius: 14px;
                    padding: 13px 15px;
                    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
                    z-index: 99999;
                    font-family: 'Poppins', sans-serif;
                    animation: tukakuSlideDown 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }
                .tukaku-bell-active {
                    animation: tukakuBellRing 0.8s ease-in-out 2;
                    color: #1c1c1c !important;
                }
            `;
            document.head.appendChild(styleEl);
        }

        const lama = document.querySelector(".tukaku-toast-notif");
        if (lama) lama.remove();

        const toast = document.createElement("div");
        toast.className = "tukaku-toast-notif";
        toast.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:5px;">
                <span style="font-size:12px; font-weight:700; color:#FFF23D; line-height:1.3;">
                    <i class="fa fa-bell" aria-hidden="true"></i> ${escapeHTML(judul)}
                </span>
                <span style="font-size:10px; color:#cbd5e1; white-space:nowrap;">Baru saja</span>
            </div>
            <div style="font-size:11.5px; line-height:1.45; color:#f1f5f9; word-break:break-word;">${escapeHTML(isiPesan)}</div>
        `;
        document.body.appendChild(toast);

        setTimeout(() => {
            if (toast && toast.parentNode) toast.remove();
        }, 2500);
    }

    function tentukanPathNotifikasi() {
        const path = window.location.pathname.replace(/\\/g, "/");
        if (path.includes("/page/TUKAKU_Notifikasi/")) {
            return "notifikasi.html";
        }
        if (path.includes("/page/")) {
            return "../TUKAKU_Notifikasi/notifikasi.html";
        }
        return "page/TUKAKU_Notifikasi/notifikasi.html";
    }

    function perbaruiBadgeLonceng() {
        if (!document.body) return;
        const belumDibaca = ambilSemuaNotif().filter((n) => !n.dibaca).length;
        const targetHref = tentukanPathNotifikasi();

        const ikonLonceng = document.querySelectorAll(".fa-bell, [data-icon='bell'], .icon-bell");
        ikonLonceng.forEach((ikon) => {
            let link = ikon.closest("a");
            if (!link) {
                link = document.createElement("a");
                link.href = targetHref;
                link.setAttribute("aria-label", "Notifikasi");
                link.style.cssText =
                    "display:inline-flex; align-items:center; justify-content:center; color:#CFCFCF; text-decoration:none; position:relative; z-index:30; cursor:pointer;";
                if (ikon.parentNode) {
                    ikon.parentNode.insertBefore(link, ikon);
                    link.appendChild(ikon);
                }
            } else {
                const hrefSaatIni = String(link.getAttribute("href") || "");
                if (
                    !hrefSaatIni ||
                    hrefSaatIni === "#" ||
                    hrefSaatIni.endsWith(".js") ||
                    hrefSaatIni.includes("TUKAKU_Notifikasi/index.html")
                ) {
                    link.setAttribute("href", targetHref);
                }
                link.style.position = "relative";
                link.style.display = "inline-flex";
                link.style.zIndex = "30";
                link.style.cursor = "pointer";
            }

            let badge = link.querySelector(".tukaku-bell-badge");
            if (belumDibaca > 0) {
                ikon.classList.add("tukaku-bell-active");
                if (!badge) {
                    badge = document.createElement("span");
                    badge.className = "tukaku-bell-badge";
                    badge.style.cssText =
                        "position:absolute; top:-6px; right:-8px; background:#ef4444; color:#ffffff; font-size:9.5px; font-weight:700; min-width:16px; height:16px; border-radius:999px; display:inline-flex; align-items:center; justify-content:center; padding:0 4px; line-height:1; box-shadow:0 2px 6px rgba(0,0,0,0.25); pointer-events:none;";
                    link.appendChild(badge);
                }
                badge.textContent = belumDibaca > 99 ? "99+" : String(belumDibaca);
            } else {
                ikon.classList.remove("tukaku-bell-active");
                if (badge) badge.remove();
            }
        });
    }

    function buatItemNotif({
        tipe,
        judul,
        pesan,
        nominal = 0,
        namaTukang = "",
        kodePesanan = "",
        rincianTambahan = [],
        syncKey = "",
        senyap = false
    }) {
        const jejak = ambilJejakSync();
        if (syncKey && jejak.includes(syncKey)) return null;

        const daftar = ambilSemuaNotif();
        const itemBaru = {
            id: "NTF-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
            tipe: tipe || "info",
            judul: judul || "Notifikasi TUKAKU",
            pesan: pesan || "",
            nominal: parseAngkaAman(nominal),
            namaTukang,
            kodePesanan,
            rincianTambahan: Array.isArray(rincianTambahan) ? rincianTambahan : [],
            waktu: waktuSekarang(),
            dibaca: false,
            baru: true
        };

        daftar.unshift(itemBaru);
        simpanSemuaNotif(daftar, true);

        if (syncKey) {
            jejak.push(syncKey);
            simpanJejakSync(jejak);
        }

        if (!senyap) {
            let teksRingkasHP = itemBaru.pesan;
            if (itemBaru.tipe === "tambah-harga" && itemBaru.rincianTambahan.length > 0) {
                const detailStr = itemBaru.rincianTambahan
                    .map((r) => `${r.nama} (${formatRupiah(r.harga)})`)
                    .join(", ");
                teksRingkasHP += ` • Tambahan: ${detailStr}`;
            }
            tampilkanNotifikasiHP(itemBaru.judul, teksRingkasHP);
            tampilkanBannerAnimasi(itemBaru.judul, teksRingkasHP);
        }

        window.dispatchEvent(new CustomEvent("tukaku:notif-diperbarui", { detail: itemBaru }));
        return itemBaru;
    }

    function prosesObjekTransaksi(obj, idxFallback) {
        if (!obj || typeof obj !== "object") return;

        const kode = String(obj.id || obj.kode || obj.kodePesanan || obj.orderId || `PSN-${idxFallback + 1}`);
        const tukang = String(obj.namaTukang || obj.tukang || obj.mitra || "Tukang").trim();
        const status = String(obj.status || obj.statusPerjalanan || obj.statusPembayaran || "").toLowerCase().trim();
        const nominal = parseAngkaAman(obj.totalHarga || obj.total || obj.harga || obj.nominal || obj.jumlah || 0);

        const isTopUp =
            String(obj.tipe || obj.jenis || "").toLowerCase().includes("topup") ||
            String(obj.judul || "").toLowerCase().includes("top up");

        if (isTopUp && nominal > 0) {
            const metode = String(obj.metode || obj.channel || "TukaPay").trim();
            const keyTopup = String(obj.id || obj.timestamp || obj.waktu || `${kode}_${nominal}`);
            buatItemNotif({
                tipe: "topup",
                judul: "Top Up TukaPay Berhasil",
                pesan: `Saldo TukaPay berhasil bertambah sebesar ${formatRupiah(nominal)} melalui ${metode}.`,
                nominal,
                syncKey: `TOPUP_OBJ_${keyTopup}`
            });
        }

        const isBayar =
            !isTopUp &&
            (obj.sudahBayar === true ||
                obj.dibayar === true ||
                obj.pembayaranBerhasil === true ||
                [
                    "diperjalanan",
                    "berjalan",
                    "selesai",
                    "lunas",
                    "berhasil",
                    "sukses",
                    "paid",
                    "success"
                ].includes(status));

        if (isBayar) {
            const jejakPenanda = String(obj.waktuBayar || obj.tanggalBayar || obj.timestamp || obj.updatedAt || "");
            buatItemNotif({
                tipe: "pembayaran",
                judul: "Pembayaran Berhasil",
                pesan: `Pembayaran pesanan ${kode} untuk tukang ${tukang}${nominal > 0 ? ` sebesar ${formatRupiah(nominal)}` : ""} telah berhasil.`,
                nominal,
                namaTukang: tukang,
                kodePesanan: kode,
                syncKey: `BAYAR_${kode}_${nominal}_${jejakPenanda || status}`
            });
        }

        const sumberTambahan =
            obj.rincianTambahan ||
            obj.itemTambahan ||
            obj.tambahanBiaya ||
            obj.biayaTambahan ||
            obj.itemsTambahan ||
            [];

        if (Array.isArray(sumberTambahan) && sumberTambahan.length > 0) {
            const rincianBersih = rincianDariSumber(sumberTambahan);
            if (rincianBersih.length > 0) {
                const totalTambahan = rincianBersih.reduce((sum, item) => sum + item.harga, 0);
                buatItemNotif({
                    tipe: "tambah-harga",
                    judul: "Penambahan Biaya oleh Tukang",
                    pesan: `Tukang ${tukang} (${kode}) menambahkan biaya sebesar ${formatRupiah(totalTambahan)}.`,
                    nominal: totalTambahan,
                    namaTukang: tukang,
                    kodePesanan: kode,
                    rincianTambahan: rincianBersih,
                    syncKey: `TAMBAH_${kode}_${JSON.stringify(rincianBersih)}`
                });
            }
        }
    }

    function rincianDariSumber(sumberTambahan) {
        return sumberTambahan
            .map((it) => {
                if (typeof it === "string") return { nama: it.trim(), harga: 0 };
                return {
                    nama: String(it.nama || it.item || it.keterangan || it.judul || it.label || "Item tambahan").trim(),
                    harga: parseAngkaAman(it.harga || it.biaya || it.nominal || it.jumlah || 0)
                };
            })
            .filter((it) => it.nama || it.harga > 0);
    }

    function sinkronkanDariLocalStorage() {
        const rawSaldo = localStorage.getItem(KEY_SALDO);
        if (rawSaldo !== null && String(rawSaldo).trim() !== "") {
            const saldoSekarang = parseAngkaAman(rawSaldo);
            const rawSaldoTercatat = localStorage.getItem(KEY_SALDO_TERCATAT);
            if (rawSaldoTercatat !== null && String(rawSaldoTercatat).trim() !== "") {
                const saldoLalu = parseAngkaAman(rawSaldoTercatat);
                if (saldoSekarang > saldoLalu) {
                    const selisih = saldoSekarang - saldoLalu;
                    buatItemNotif({
                        tipe: "topup",
                        judul: "Top Up TukaPay Berhasil",
                        pesan: `Saldo TukaPay bertambah sebesar ${formatRupiah(selisih)} (Saldo saat ini: ${formatRupiah(saldoSekarang)}).`,
                        nominal: selisih,
                        syncKey: `TOPUP_SALDO_${saldoLalu}_TO_${saldoSekarang}`
                    });
                }
            }
            localStorage.setItem(KEY_SALDO_TERCATAT, String(saldoSekarang));
        }

        const skipKeys = new Set([KEY_NOTIF, KEY_JEJAK_SYNC, KEY_SALDO_TERCATAT, KEY_SCAN_HASH]);
        const parts = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || skipKeys.has(k)) continue;
            const lower = k.toLowerCase();
            if (
                !lower.includes("tukaku") &&
                !lower.includes("pesanan") &&
                !lower.includes("topup") &&
                !lower.includes("bayar") &&
                !lower.includes("order") &&
                !lower.includes("transaksi")
            ) {
                continue;
            }
            const val = localStorage.getItem(k) || "";
            parts.push(`${k}:${val}`);
            try {
                const parsed = JSON.parse(val);
                if (Array.isArray(parsed)) {
                    parsed.forEach((item, idx) => prosesObjekTransaksi(item, idx));
                } else if (parsed && typeof parsed === "object") {
                    prosesObjekTransaksi(parsed, 0);
                }
            } catch (_) {}
        }

        const hashNow = parts.join("||");
        if (hashNow !== (localStorage.getItem(KEY_SCAN_HASH) || "")) {
            localStorage.setItem(KEY_SCAN_HASH, hashNow);
        }
    }

    function catatPembayaranBerhasil({ kodePesanan = "", namaTukang = "", total = 0, metode = "TukaPay" } = {}) {
        const rawSaldo = localStorage.getItem(KEY_SALDO);
        if (rawSaldo !== null && String(rawSaldo).trim() !== "") {
            localStorage.setItem(KEY_SALDO_TERCATAT, String(parseAngkaAman(rawSaldo)));
        }
        const kodeAman = kodePesanan || "PSN-" + Date.now();
        const tukangAman = namaTukang || "Tukang";
        return buatItemNotif({
            tipe: "pembayaran",
            judul: "Pembayaran Berhasil",
            pesan: `Pembayaran pesanan ${kodeAman} untuk tukang ${tukangAman} sebesar ${formatRupiah(total)} via ${metode} berhasil.`,
            nominal: total,
            namaTukang: tukangAman,
            kodePesanan: kodeAman
        });
    }

    window.TukakuNotif = {
        mintaIzin: mintaIzinNotifikasiHP,
        sinkronkan: () => {
            sinkronkanDariLocalStorage();
            perbaruiBadgeLonceng();
        },
        perbaruiBadge: perbaruiBadgeLonceng,
        kirim: (payload) => buatItemNotif(payload || {}),
        pembayaranBerhasil: catatPembayaranBerhasil,
        topUpBerhasil: ({ nominal = 0, metode = "TukaPay", saldoBaru = null } = {}) => {
            const nilaiTopUp = parseAngkaAman(nominal);
            if (saldoBaru !== null && saldoBaru !== undefined) {
                localStorage.setItem(KEY_SALDO_TERCATAT, String(parseAngkaAman(saldoBaru)));
            }
            return buatItemNotif({
                tipe: "topup",
                judul: "Top Up TukaPay Berhasil",
                pesan: `Saldo TukaPay berhasil bertambah sebesar ${formatRupiah(nilaiTopUp)} melalui ${metode}.`,
                nominal: nilaiTopUp
            });
        },
        tukangTambahHarga: ({ kodePesanan = "", namaTukang = "", rincianTambahan = [] } = {}) => {
            const totalTambahan = (rincianTambahan || []).reduce((acc, it) => acc + parseAngkaAman(it.harga || 0), 0);
            return buatItemNotif({
                tipe: "tambah-harga",
                judul: "Penambahan Biaya oleh Tukang",
                pesan: `Tukang ${namaTukang || "Tukang"} (${kodePesanan || "-"}) menambahkan biaya sebesar ${formatRupiah(totalTambahan)}.`,
                nominal: totalTambahan,
                namaTukang,
                kodePesanan,
                rincianTambahan
            });
        }
    };

    window.addEventListener("tukaku:pembayaran-sukses", (e) => {
        catatPembayaranBerhasil(e.detail || {});
    });

    if (broadcastChannel) {
        broadcastChannel.onmessage = () => {
            sinkronkanDariLocalStorage();
            perbaruiBadgeLonceng();
            window.dispatchEvent(new CustomEvent("tukaku:notif-diperbarui"));
        };
    }

    window.addEventListener("storage", function (e) {
        if (e.key !== KEY_JEJAK_SYNC && e.key !== KEY_SCAN_HASH) {
            sinkronkanDariLocalStorage();
            perbaruiBadgeLonceng();
        }
    });

    setInterval(() => {
        sinkronkanDariLocalStorage();
        perbaruiBadgeLonceng();
    }, 1500);

    function jalankanAwal() {
        sinkronkanDariLocalStorage();
        perbaruiBadgeLonceng();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", jalankanAwal);
    } else {
        jalankanAwal();
    }
})();