/* แจ้งเคลม > แจ้งเคลม PA: เลือกสถานศึกษาหรือ AppID ก่อนค้นหาผู้เอาประกัน */
(function () {
  "use strict";

  const byId = id => document.getElementById(id);
  const state = { matches: [], context: null, results: [], page: 1, searched: false, demoSchools: [], selectedRow: null };

  function rows() {
    return typeof claimMonitorRows !== "undefined"
      ? claimMonitorRows.filter(row => row.product === "PA")
      : [];
  }

  function academicYear(row) {
    // The current PA monitor mock has no school-year field; its sample cohort is 2569.
    return String(row.academicYear || "2569");
  }

  function normalize(value) {
    return String(value || "").toLocaleLowerCase().replace(/\s+/g, "").replace(/-/g, "");
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function display(value) {
    return value === undefined || value === null || String(value).trim() === "" ? "-" : String(value);
  }

  function effectiveDate(row) {
    // Existing PA demo rule: legacy rows use their coverage start when no effective date is stored.
    return display(row.coverageEffectiveDate || row.effectiveDate || row.start);
  }

  function schoolLocation(row) {
    // Insured address belongs to the person; show only school-specific location fields here.
    return {
      address: display(row.schoolAddress),
      district: display(row.schoolDistrict),
      subdistrict: display(row.schoolSubdistrict)
    };
  }

  function setError(id, show) {
    byId(id + "Error")?.classList.toggle("hidden", !show);
    byId(id)?.classList.toggle("claim-pa-school-invalid", show);
    byId(id)?.setAttribute("aria-invalid", String(show));
  }

  function nameParts(row) {
    const parts = String(row.name || "").trim().split(/\s+/);
    const lastName = parts.length > 1 ? parts.pop() : "";
    const firstName = parts.join(" ").replace(/^(?:นาย|นางสาว|นาง|ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง)\s*/, "");
    return { firstName: normalize(firstName), lastName: normalize(lastName) };
  }

  function clearInsuredResults() {
    state.results = [];
    state.page = 1;
    state.searched = false;
    state.selectedRow = null;
    byId("claimPaInsuredSearchWorkspace").hidden = false;
    byId("claimPaSelectedInsured").hidden = true;
    byId("claimPaInsuredHeading").hidden = false;
    byId("claimPaInsuredHeadingText").textContent = "ค้นหาผู้เอาประกัน";
    render();
  }

  function invalidateContext() {
    state.matches = [];
    state.context = null;
    byId("claimPaSchoolMatches").innerHTML = "";
    byId("claimPaSchoolStage").classList.remove("hidden");
    byId("claimPaInsuredSection").classList.add("hidden");
    clearInsuredResults();
  }

  function renderMatches() {
    const keyword = normalize(byId("claimPaSchoolKeyword").value);
    const showDemoExamples = document.documentElement.dataset.claimAgentMode === "demo" && !keyword && state.demoSchools.length > 0;
    byId("claimPaSchoolDemoExamples").hidden = !showDemoExamples;
    byId("claimPaSchoolMatchesStatus").hidden = showDemoExamples;
    byId("claimPaSchoolMatches").hidden = showDemoExamples;
    byId("claimPaSchoolMatchesStatus").textContent = keyword
      ? `พบ ${state.matches.length} สถานศึกษา`
      : `สถานศึกษาที่มีข้อมูล — เลือกได้ทันที`;
    byId("claimPaSchoolMatches").innerHTML = state.matches.length
      ? state.matches.map((match, index) => `<button type="button" data-context-index="${index}">
          <span class="material-icons-round claim-pa-choice-icon" aria-hidden="true">school</span>
          <span class="claim-pa-choice-copy"><strong>${escapeHtml(match.school)}</strong><small>AppID ${escapeHtml(match.appId)} · ${escapeHtml(match.province)} · ปีการศึกษา ${escapeHtml(match.year)}</small></span>
          <span class="material-icons-round claim-pa-choice-arrow" aria-hidden="true">chevron_right</span>
        </button>`).join("")
      : '<p class="claim-pa-school-empty">ไม่พบสถานศึกษา ลองตรวจชื่อหรือ AppID อีกครั้ง</p>';
  }

  function renderDemoExamples() {
    const seen = new Set();
    state.demoSchools = document.documentElement.dataset.claimAgentMode === "demo"
      ? rows().filter(row => {
        if (academicYear(row) !== byId("claimPaAcademicYear").value) return false;
        if (byId("claimPaSchoolProvinceFilter").value && row.province !== byId("claimPaSchoolProvinceFilter").value) return false;
        const key = [academicYear(row), row.province, row.school].join("|");
        if (!row.school || row.school === "-" || seen.has(key)) return false;
        seen.add(key);
        return true;
      }).slice(0, 3)
      : [];
    byId("claimPaSchoolDemoButtons").innerHTML = state.demoSchools.map((row, index) =>
      `<button type="button" data-demo-school-index="${index}"><span class="material-icons-round" aria-hidden="true">school</span><span class="claim-pa-demo-school-copy"><strong>${escapeHtml(row.school)}</strong><small>AppID ${escapeHtml(row.appId)} · ${escapeHtml(row.province)}</small></span><span class="claim-pa-demo-school-action">เลือก<span class="material-icons-round" aria-hidden="true">chevron_right</span></span></button>`).join("");
  }

  function contextRows() {
    const context = state.context;
    if (!context) return [];
    return rows().filter(row => context.kind === "appId" ? row.appId === context.appId
      : academicYear(row) === context.year && row.province === context.province
        && row.school === context.school);
  }

  function chooseContext(index) {
    const context = state.matches[index];
    if (!context) return;
    state.context = context;
    const schoolRow = contextRows()[0] || {};
    const location = schoolLocation(schoolRow);
    byId("claimPaSelectedContext").textContent = context.school;
    byId("claimPaSelectedContextDetail").textContent = `AppID ${context.appId} · ปีการศึกษา ${context.year}`;
    byId("claimPaSchoolProvince").textContent = display(context.province);
    const districtLabel = context.province === "กรุงเทพมหานคร" ? "เขต" : "อำเภอ";
    const subdistrictLabel = context.province === "กรุงเทพมหานคร" ? "แขวง" : "ตำบล";
    byId("claimPaSchoolAddressLine").textContent = [
      location.address !== "-" ? location.address : "",
      location.subdistrict !== "-" ? `${subdistrictLabel}${location.subdistrict}` : "",
      location.district !== "-" ? `${districtLabel}${location.district}` : ""
    ].filter(Boolean).join(" ") || "-";
    byId("claimPaSchoolPlan").textContent = display(schoolRow.plan);
    byId("claimPaSchoolStart").textContent = display(schoolRow.start);
    byId("claimPaSchoolEnd").textContent = display(schoolRow.end);
    byId("claimPaSchoolStatus").textContent = display(schoolRow.appStatus);
    byId("claimPaSchoolDetails").open = false;
    byId("claimPaSchoolStage").classList.add("hidden");
    byId("claimPaInsuredSection").classList.remove("hidden");
    byId("claimPaInsuredType").value = "name";
    syncInsuredType();
  }

  function renderInsuredDemoExamples() {
    const examples = document.documentElement.dataset.claimAgentMode === "demo" && state.context
      && byId("claimPaInsuredType").value === "name"
      ? contextRows().filter(row => nameParts(row).firstName && nameParts(row).lastName).slice(0, 3)
      : [];
    byId("claimPaInsuredDemoExamples").hidden = !examples.length;
    byId("claimPaInsuredDemoButtons").innerHTML = examples.map(row =>
      `<button type="button" data-demo-app-id="${escapeHtml(row.appId)}">${escapeHtml(row.name)}</button>`).join("");
  }

  function syncInsuredType() {
    const type = byId("claimPaInsuredType").value;
    const nameMode = type === "name";
    byId("claimPaInsuredKeywordField").classList.toggle("hidden", nameMode);
    byId("claimPaNameFields").classList.toggle("hidden", !nameMode);
    byId("claimPaInsuredKeyword").disabled = nameMode;
    byId("claimPaFirstName").disabled = !nameMode;
    byId("claimPaLastName").disabled = !nameMode;
    byId("claimPaInsuredKeyword").placeholder = type === "idCard" ? "ระบุเลขบัตรประชาชน"
      : type === "passport" ? "ระบุ Passport/GCode" : "ระบุเลขประจำตัวผู้เอาประกัน";
    ["claimPaInsuredKeyword", "claimPaFirstName", "claimPaLastName"].forEach(id => {
      byId(id).value = "";
      setError(id, false);
    });
    clearInsuredResults();
    renderInsuredDemoExamples();
  }

  function render() {
    const size = Number(byId("claimPaSchoolPageSize").value) || 10;
    const count = state.results.length;
    const pages = Math.max(1, Math.ceil(count / size));
    state.page = Math.min(Math.max(1, state.page), pages);
    const start = (state.page - 1) * size;
    const visible = state.results.slice(start, start + size);
    byId("claimPaSchoolResults").hidden = !state.searched;
    byId("claimPaInsuredResultSummary").hidden = count === 0;
    byId("claimPaInsuredResultCount").textContent = `พบ ${count} รายชื่อ`;
    byId("claimPaSchoolResults").innerHTML = visible.length
      ? `<table class="claim-pa-insured-table"><thead><tr>
          <th scope="col">เลขบัตรประชาชน/Passport</th><th scope="col">ชื่อ-นามสกุล (ผู้เอาประกัน)</th><th scope="col">ประเภทผู้เอาประกัน</th><th scope="col">สถานะ</th><th scope="col">วันที่เริ่มคุ้มครอง</th><th scope="col">วันที่มีผลคุ้มครอง</th><th scope="col">วันที่สิ้นสุดคุ้มครอง</th><th scope="col">เลือก</th>
        </tr></thead><tbody>${visible.map(row => `<tr>
          <td data-label="เลขบัตรประชาชน/Passport">${escapeHtml(display(row.idCard || row.passport || row.gCode))}</td>
          <td data-label="ชื่อ-นามสกุล (ผู้เอาประกัน)">${escapeHtml(display(row.name))}</td>
          <td data-label="ประเภทผู้เอาประกัน">${escapeHtml(display(row.insuredType || "นักเรียน"))}</td>
          <td data-label="สถานะ">${escapeHtml(display(row.appStatus))}</td>
          <td data-label="วันที่เริ่มคุ้มครอง">${escapeHtml(display(row.start))}</td>
          <td data-label="วันที่มีผลคุ้มครอง">${escapeHtml(effectiveDate(row))}</td>
          <td data-label="วันที่สิ้นสุดคุ้มครอง">${escapeHtml(display(row.end))}</td>
          <td data-label="เลือก"><button type="button" class="claim-pa-select-insured" data-select-app-id="${escapeHtml(row.appId)}" aria-label="เลือกผู้เอาประกัน ${escapeHtml(row.name)} เพื่อดูรายละเอียดและประวัติการเคลม">เลือกผู้เอาประกัน</button></td>
        </tr>`).join("")}</tbody></table>`
      : state.searched ? '<p class="claim-pa-school-empty">ไม่พบผู้เอาประกัน ลองตรวจข้อมูลแล้วค้นหาอีกครั้ง</p>' : '';
    byId("claimPaSchoolPageNumber").textContent = `หน้า ${state.page}`;
    byId("claimPaSchoolCount").textContent = count ? `${start + 1}-${Math.min(start + size, count)} จาก ${count}` : "0-0 จาก 0";
    byId("claimPaSchoolPrev").disabled = state.page <= 1;
    byId("claimPaSchoolNextPage").disabled = state.page >= pages;
    byId("claimPaSchoolPagination").classList.toggle("hidden", count <= size);
  }

  function reset() {
    const years = [...new Set(rows().map(academicYear))].sort((a, b) => Number(b) - Number(a));
    byId("claimPaAcademicYear").innerHTML = years.map(year => `<option value="${escapeHtml(year)}">${escapeHtml(year)}</option>`).join("");
    byId("claimPaAcademicYear").value = years[0] || "";
    const provinces = [...new Set(rows().map(row => row.province).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th"));
    byId("claimPaSchoolProvinceFilter").innerHTML = '<option value="">ทุกจังหวัด</option>'
      + provinces.map(province => `<option value="${escapeHtml(province)}">${escapeHtml(province)}</option>`).join("");
    byId("claimPaSchoolProvinceFilter").value = "";
    byId("claimPaSchoolKeyword").value = "";
    byId("claimPaSchoolPageSize").value = "10";
    invalidateContext();
    searchSchool({ preventDefault() {} });
  }

  function searchSchool(event) {
    event.preventDefault();
    const keyword = normalize(byId("claimPaSchoolKeyword").value);
    const year = byId("claimPaAcademicYear").value;
    const province = byId("claimPaSchoolProvinceFilter").value;
    invalidateContext();
    const found = rows().filter(row => academicYear(row) === year && row.school && row.school !== "-"
      && (!province || row.province === province)
      && (!keyword || normalize(row.school).includes(keyword) || normalize(row.appId).includes(keyword)));
    const seen = new Set();
    state.matches = found.filter(row => {
      const key = keyword && normalize(row.appId).includes(keyword) ? String(row.appId)
        : [academicYear(row), row.province, row.school].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, keyword ? 50 : 3).map(row => ({ kind: keyword && normalize(row.appId).includes(keyword) ? "appId" : "school", year: academicYear(row), province: row.province,
      school: row.school || "-", appId: row.appId }));
    renderDemoExamples();
    renderMatches();
  }

  function searchInsured(event) {
    event.preventDefault();
    if (!state.context) return;
    const type = byId("claimPaInsuredType").value;
    const keyword = normalize(byId("claimPaInsuredKeyword").value);
    const firstName = normalize(byId("claimPaFirstName").value);
    const lastName = normalize(byId("claimPaLastName").value);
    setError("claimPaInsuredKeyword", type !== "name" && !keyword);
    setError("claimPaFirstName", type === "name" && !firstName);
    setError("claimPaLastName", type === "name" && !lastName);
    state.page = 1;
    const incomplete = type === "name" ? !firstName || !lastName : !keyword;
    state.searched = !incomplete;
    state.results = incomplete ? [] : contextRows().filter(row => {
      if (type === "name") {
        const name = nameParts(row);
        return name.firstName.includes(firstName) && name.lastName.includes(lastName);
      }
      if (type === "idCard") return normalize(row.idCard).includes(keyword);
      if (type === "passport") return normalize(row.passport).includes(keyword) || normalize(row.gCode).includes(keyword);
      if (type === "studentRef") return normalize(row.studentRef).includes(keyword);
      return false;
    });
    render();
    if (!incomplete) byId("claimPaSchoolResults").scrollIntoView?.({ block: "nearest" });
  }

  function selectInsured(row) {
    if (!row || !state.context || !contextRows().includes(row)) return;
    state.selectedRow = row;
    byId("claimPaInsuredSearchWorkspace").hidden = true;
    byId("claimPaSelectedInsured").hidden = false;
    byId("claimPaInsuredHeading").hidden = true;
    byId("claimPaSelectedInsuredName").textContent = display(row.name);
    const history = Array.isArray(row.claimHistory) ? row.claimHistory : [];
    byId("claimPaSelectedHistoryCount").textContent = `${history.length} รายการ`;
    byId("claimPaSelectedHistoryList").innerHTML = history.length
      ? `<div class="claim-pa-history-table-wrap"><table class="claim-pa-history-table"><thead><tr><th scope="col">เลขที่เคลม</th><th scope="col">เลขที่ Case</th><th scope="col">อาการสำคัญ (ChiefComplain)</th><th scope="col">วันที่เกิดเหตุ</th><th scope="col">ยอดเงินตามใบเสร็จรวม</th><th scope="col">ยอดจ่ายรวม</th></tr></thead><tbody>${history.flatMap(item => {
          const cases = Array.isArray(item.cases) && item.cases.length ? item.cases : [null];
          return cases.map(caseItem => `<tr>
            <td>${escapeHtml(display(item.claimNo))}</td>
            <td>${escapeHtml(display(caseItem?.caseNo))}</td>
            <td>${escapeHtml(display(caseItem?.chiefComplaint || item.chiefComplaint || item.diagnosis))}</td>
            <td>${escapeHtml(display(caseItem?.serviceDate || item.incidentDate || item.serviceDate))}</td>
            <td>${escapeHtml(display(caseItem?.claimAmount || item.claimAmount))}</td>
            <td>${escapeHtml(display(caseItem?.paidAmount || item.paidAmount))}</td>
          </tr>`);
        }).join("")}</tbody></table></div>`
      : '<p class="claim-pa-history-empty">ยังไม่มีประวัติการเคลม</p>';
    byId("claimPaSelectedInsured").scrollIntoView?.({ block: "start", behavior: "smooth" });
  }

  function continueClaim() {
    const row = state.selectedRow;
    if (!row || typeof window.ClaimMonitorContextFilters?.openProductSearch !== "function") return;
    window.ClaimMonitorContextFilters.openProductSearch("PA", "", row.appId);
    const selectedIndex = typeof claimMonitorFilteredRows !== "undefined" && Array.isArray(claimMonitorFilteredRows)
      ? claimMonitorFilteredRows.findIndex(item => item.product === "PA" && item.appId === row.appId)
      : -1;
    if (selectedIndex >= 0 && typeof selectClaimMonitorRow === "function") selectClaimMonitorRow(selectedIndex);
  }

  byId("claimPaSchoolSearchForm")?.addEventListener("submit", searchSchool);
  byId("claimPaAcademicYear")?.addEventListener("change", searchSchool);
  byId("claimPaSchoolProvinceFilter")?.addEventListener("change", searchSchool);
  byId("claimPaSchoolKeyword")?.addEventListener("input", searchSchool);
  byId("claimPaSchoolMatches")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-context-index]");
    if (button) chooseContext(Number(button.dataset.contextIndex));
  });
  byId("claimPaSchoolDemoButtons")?.addEventListener("click", event => {
    if (document.documentElement.dataset.claimAgentMode !== "demo") return;
    const button = event.target.closest("button[data-demo-school-index]");
    const row = button && state.demoSchools[Number(button.dataset.demoSchoolIndex)];
    if (!row) return;
    byId("claimPaAcademicYear").value = academicYear(row);
    byId("claimPaSchoolProvinceFilter").value = row.province || "";
    byId("claimPaSchoolKeyword").value = row.school;
    searchSchool({ preventDefault() {} });
    chooseContext(state.matches.findIndex(match => match.school === row.school && match.province === row.province && match.year === academicYear(row)));
  });
  byId("claimPaChangeSchool")?.addEventListener("click", () => {
    byId("claimPaSchoolKeyword").value = "";
    searchSchool({ preventDefault() {} });
    byId("claimPaSchoolKeyword").focus();
  });
  byId("claimPaInsuredSearchForm")?.addEventListener("submit", searchInsured);
  byId("claimPaInsuredDemoButtons")?.addEventListener("click", event => {
    if (document.documentElement.dataset.claimAgentMode !== "demo") return;
    const button = event.target.closest("button[data-demo-app-id]");
    const row = button && contextRows().find(item => item.appId === button.dataset.demoAppId);
    if (!row) return;
    byId("claimPaInsuredType").value = "name";
    syncInsuredType();
    const name = nameParts(row);
    byId("claimPaFirstName").value = name.firstName;
    byId("claimPaLastName").value = name.lastName;
    searchInsured({ preventDefault() {} });
  });
  byId("claimPaInsuredType")?.addEventListener("change", syncInsuredType);
  byId("claimPaInsuredKeyword")?.addEventListener("input", () => setError("claimPaInsuredKeyword", false));
  byId("claimPaFirstName")?.addEventListener("input", () => setError("claimPaFirstName", false));
  byId("claimPaLastName")?.addEventListener("input", () => setError("claimPaLastName", false));
  byId("claimPaSchoolPageSize")?.addEventListener("change", () => { state.page = 1; render(); });
  byId("claimPaSchoolPrev")?.addEventListener("click", () => { state.page -= 1; render(); });
  byId("claimPaSchoolNextPage")?.addEventListener("click", () => { state.page += 1; render(); });
  byId("claimPaSchoolResults")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-select-app-id]");
    const row = button && state.results.find(item => item.appId === button.dataset.selectAppId);
    if (row) selectInsured(row);
  });
  byId("claimPaChangeInsured")?.addEventListener("click", () => {
    state.selectedRow = null;
    byId("claimPaSelectedInsured").hidden = true;
    byId("claimPaInsuredSearchWorkspace").hidden = false;
    byId("claimPaInsuredHeading").hidden = false;
    byId("claimPaInsuredHeadingText").textContent = "ค้นหาผู้เอาประกัน";
    byId("claimPaInsuredHeading").scrollIntoView?.({ block: "start", behavior: "smooth" });
  });
  byId("claimPaContinueClaim")?.addEventListener("click", continueClaim);

  window.ClaimPaSchoolSearch = Object.freeze({ reset });
})();
