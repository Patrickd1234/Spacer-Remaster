/** Saves CSV text as a file (with a BOM so spreadsheets read UTF-8) */
export function downloadCsv(name, csv) {
    const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }))
    const link = Object.assign(document.createElement("a"), { href: url, download: name })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
}
