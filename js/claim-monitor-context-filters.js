/* ============================================================
   Claim Monitor product selection and filter
   Uses the existing claimMonitorRows model without normalization.
   ============================================================ */
(function () {
  "use strict";

  const byId = id => document.getElementById(id);
  const searchType = byId("claimSearchType");
  const originalSearchOptions = searchType?.innerHTML || "";
  let configuredProduct = "";
  let chooserSearchMode = "";

  function syncProductSwitchers() {
    const paPage = byId("claimPaSchoolSearchPage");
    const active = paPage && !paPage.classList.contains("hidden")
      ? "PA"
      : byId("claimContextProduct")?.value || "all";
    document.querySelectorAll(".claim-product-switcher button[data-product]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.product === active));
    });
  }

  function syncProductSearchView() {
    const selected = byId("claimContextProduct")?.value || "";
    const page = byId("claimMonitorPage");
    const isCustomerProductSearch = page?.dataset.entryMode === "customer" && !!selected;
    const isAllSearch = page?.dataset.entryMode === "customer" && chooserSearchMode === "all";
    page?.classList.toggle("claim-product-search-mode", isCustomerProductSearch);
    page?.classList.toggle("claim-all-search-mode", isAllSearch);
    if (isCustomerProductSearch && configuredProduct !== selected && searchType) {
      searchType.innerHTML = selected === "PH"
        ? '<option>เลขบัตรประชาชนผู้เอาประกัน/Passport</option><option>AppID</option><option>ชื่อ - นามสกุล ผู้เอาประกัน</option>'
        : '<option>ชื่อสถานศึกษา</option>' + originalSearchOptions;
      configuredProduct = selected;
      searchType.dispatchEvent(new Event("change", { bubbles: true }));
    } else if (!isCustomerProductSearch && configuredProduct && searchType) {
      searchType.innerHTML = originalSearchOptions;
      configuredProduct = "";
    }
    if (isCustomerProductSearch) {
      byId("pageTitle").textContent = `แจ้งเคลม ${selected}`;
      byId("pageSubtitle").textContent = `แจ้งเคลม / แจ้งเคลม ${selected}`;
      byId("claimMonitorHeading").textContent = "ค้นหาชื่อผู้เอาประกัน";
      byId("claimKeywordLabel").innerHTML = 'ระบุคำค้นหา <span class="text-danger">*</span>';
      byId("claimKeyword").placeholder = "ระบุคำค้นหา";
    } else if (byId("claimMonitorHeading")) {
      byId("claimMonitorHeading").textContent = "Monitor - บันทึกเคลม";
      byId("claimKeywordLabel").textContent = "คำค้นหา";
    }
    syncProductSwitchers();
  }

  function getContext() {
    return {
      product: byId("claimContextProduct")?.value || ""
    };
  }

  function matchesContext(row, context = getContext()) {
    if (context.product && row.product !== context.product) return false;
    return true;
  }

  function reset() {
    chooserSearchMode = "";
    const product = byId("claimContextProduct");
    if (product) product.value = "";
    syncProductSearchView();
  }

  function openProductSearch(product, school = "", appId = "") {
    if (product !== "PH" && product !== "PA" && product !== "all") return;
    const advancedToggle = byId("advancedSearchToggle");
    if (advancedToggle) advancedToggle.checked = false;
    byId("advancedSearchPanel")?.classList.add("hidden");
    if (typeof showClaimMonitor === "function") showClaimMonitor(true, "customer");
    const control = byId("claimContextProduct");
    if (!control) return;
    chooserSearchMode = product === "all" ? "all" : "";
    control.value = product === "all" ? "" : product;
    control.dispatchEvent(new Event("change", { bubbles: true }));
    if (product === "PA" && (school || appId)) {
      searchType.value = appId ? "ApplicationID" : "ชื่อสถานศึกษา";
      searchType.dispatchEvent(new Event("change", { bubbles: true }));
      byId("claimKeyword").value = appId || school;
      byId("claimSearchForm").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    }
  }

  const previousFilter = window.filterClaimMonitorRows;
  if (typeof previousFilter === "function") {
    const contextFilter = function () {
      const context = getContext();
      if (context.product === "PH" && searchType?.value === "AppID" && typeof claimMonitorRows !== "undefined") {
        const normalize = value => String(value || "").toLocaleLowerCase().replace(/\s+/g, "").replace(/-/g, "");
        const keyword = normalize(byId("claimKeyword")?.value);
        return claimMonitorRows.filter(row => matchesContext(row, context) && (!keyword || normalize(row.appId).includes(keyword)));
      }
      return previousFilter.apply(this, arguments).filter(row => matchesContext(row));
    };
    window.filterClaimMonitorRows = contextFilter;
    try { filterClaimMonitorRows = contextFilter; } catch (error) {}
  }

  const previousShow = window.showClaimMonitor;
  if (typeof previousShow === "function") {
    const showWithContextReset = function (resetPage = true) {
      if (resetPage) reset();
      const result = previousShow.apply(this, arguments);
      if (resetPage && byId("claimMonitorPage")?.dataset.entryMode === "customer") chooserSearchMode = "all";
      syncProductSearchView();
      return result;
    };
    window.showClaimMonitor = showWithContextReset;
    try { showClaimMonitor = showWithContextReset; } catch (error) {}
  }

  byId("claimContextProduct")?.addEventListener("change", syncProductSearchView);
  byId("claimClearBtn")?.addEventListener("click", () => {
    if (!byId("claimMonitorPage")?.classList.contains("claim-product-search-mode") && chooserSearchMode !== "all") reset();
  });
  function handleProductSwitch(event) {
    const button = event.target.closest("button[data-product]");
    if (!button) return;
    const product = button.dataset.product;
    if (button.dataset.product === "PA") {
      if (!byId("claimPaSchoolSearchPage")?.classList.contains("hidden")) return;
      if (typeof showClaimPaSchoolSearchPage === "function") showClaimPaSchoolSearchPage();
    } else if (byId("claimMonitorPage")?.classList.contains("hidden") || button.getAttribute("aria-pressed") !== "true") {
      openProductSearch(product === "all" ? "all" : "PH");
    }
  }
  byId("claimProductSelectionButtons")?.addEventListener("click", handleProductSwitch);
  document.querySelectorAll(".claim-product-switcher").forEach(group => group.addEventListener("click", handleProductSwitch));
  byId("claimSearchForm")?.addEventListener("submit", event => {
    if (!byId("claimMonitorPage")?.classList.contains("claim-product-search-mode")) return;
    const keyword = byId("claimKeyword");
    if (keyword?.value.trim()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    keyword?.focus();
    keyword?.setCustomValidity("กรุณาระบุคำค้นหา");
    keyword?.reportValidity();
  }, true);
  byId("claimKeyword")?.addEventListener("input", event => event.target.setCustomValidity(""));
  searchType?.addEventListener("change", () => {
    if (byId("claimMonitorPage")?.classList.contains("claim-product-search-mode")) byId("claimKeyword").placeholder = "ระบุคำค้นหา";
  });
  if (!byId("claimMonitorPage")?.classList.contains("hidden") && byId("claimMonitorPage")?.dataset.entryMode === "customer") {
    chooserSearchMode = "all";
  }
  syncProductSearchView();

  window.ClaimMonitorContextFilters = Object.freeze({
    getContext,
    matchesContext,
    reset,
    openProductSearch,
    syncProductSwitchers
  });
})();
