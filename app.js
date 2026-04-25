const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const state = {
  data: null,
  selectedDay: 1,
  selectedTag: "all",
  searchTerm: "",
  viewMode: "overview",
  selectedMealIndex: 0,
};

const STORAGE_KEYS = {
  groceries: "diet-plan-groceries-v1",
  mealPrep: "diet-plan-meal-prep-v1",
};

const elements = {
  heroLede: document.getElementById("hero-lede"),
  sourceMetadata: document.getElementById("source-metadata"),
  importantNote: document.getElementById("important-note"),
  howToUse: document.getElementById("how-to-use"),
  plateRule: document.getElementById("plate-rule"),
  weeklyOverviewBody: document.getElementById("weekly-overview-body"),
  dayTabs: document.getElementById("day-tabs"),
  summaryGrid: document.getElementById("summary-grid"),
  selectedDayHeading: document.getElementById("selected-day-heading"),
  selectedDaySubtitle: document.getElementById("selected-day-subtitle"),
  mealsHeading: document.getElementById("meals-heading"),
  resultsMeta: document.getElementById("meal-results-meta"),
  dayContent: document.getElementById("day-content"),
  mealDetailTitle: document.getElementById("meal-detail-title"),
  mealDetailSubtitle: document.getElementById("meal-detail-subtitle"),
  mealDetailBody: document.getElementById("meal-detail-body"),
  mealVisual: document.getElementById("meal-visual"),
  detailToggle: document.getElementById("detail-toggle"),
  markSelected: document.getElementById("mark-selected"),
  tagFilter: document.getElementById("tag-filter"),
  searchInput: document.getElementById("search-input"),
  optionalSnacks: document.getElementById("optional-snacks"),
  substitutions: document.getElementById("substitutions"),
  groceryList: document.getElementById("grocery-list"),
  mealPrep: document.getElementById("meal-prep"),
  adjustmentRules: document.getElementById("adjustment-rules"),
  references: document.getElementById("references"),
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  try {
    const response = await fetch("data/plan.json");
    if (!response.ok) {
      throw new Error(`Failed to load plan.json (${response.status})`);
    }

    state.data = await response.json();
    setupControls();
    populateStaticSections();
    syncDayFromHash();
    render();
    window.addEventListener("hashchange", handleHashChange);
  } catch (error) {
    elements.dayContent.innerHTML = `<div class="empty-state">Unable to load the meal plan data. ${escapeHtml(error.message)}</div>`;
  }
}

function setupControls() {
  const tags = new Set();
  state.data.days.forEach((day) => day.meals.forEach((meal) => meal.tags.forEach((tag) => tags.add(tag))));

  [...tags].sort().forEach((tag) => {
    const option = document.createElement("option");
    option.value = tag;
    option.textContent = formatTagLabel(tag);
    elements.tagFilter.append(option);
  });

  elements.searchInput.addEventListener("input", (event) => {
    state.searchTerm = event.target.value.trim().toLowerCase();
    state.selectedMealIndex = 0;
    renderMeals();
  });

  elements.tagFilter.addEventListener("change", (event) => {
    state.selectedTag = event.target.value;
    state.selectedMealIndex = 0;
    renderMeals();
  });

  document.querySelectorAll('input[name="view-mode"]').forEach((radio) => {
    radio.addEventListener("change", (event) => {
      state.viewMode = event.target.value;
      renderMeals();
    });
  });

  elements.detailToggle.addEventListener("click", () => {
    const detailBlocks = [...elements.mealDetailBody.querySelectorAll("[data-detail-block]")];
    const shouldHide = !detailBlocks[0]?.hasAttribute("hidden");
    detailBlocks.forEach((block) => {
      if (shouldHide) {
        block.setAttribute("hidden", "");
      } else {
        block.removeAttribute("hidden");
      }
    });
    elements.detailToggle.textContent = shouldHide ? "Show details" : "Hide details";
  });
}

function populateStaticSections() {
  const { meta, importantNote, howToUse, plateRule, weeklyOverview } = state.data;

  elements.sourceMetadata.innerHTML = `
    <h3>Source</h3>
    <p>${escapeHtml(meta.subtitle)}</p>
    <div class="source-chip">File: ${escapeHtml(meta.sourceFile)}</div>
    <div class="source-chip">Created: ${escapeHtml(meta.creationDate)}</div>
  `;

  elements.importantNote.innerHTML = renderBulletSection("Important note", importantNote);
  elements.howToUse.innerHTML = renderBulletSection("How to use this plan", howToUse);
  elements.plateRule.innerHTML = renderBulletSection("Simple plate rule for Bangladeshi meals", plateRule);

  elements.weeklyOverviewBody.innerHTML = weeklyOverview
    .map(
      (row) => `
        <tr>
          <td><strong>${escapeHtml(WEEKDAY_NAMES[row.dayNumber - 1])}</strong><br />Day ${row.dayNumber}</td>
          <td>${escapeHtml(row.meal1)}</td>
          <td>${escapeHtml(row.meal2)}</td>
          <td>${escapeHtml(row.meal3)}</td>
          <td>${escapeHtml(row.dailyTarget)}</td>
        </tr>
      `,
    )
    .join("");

  elements.optionalSnacks.innerHTML = renderBulletSection("Optional snacks if hungry", state.data.optionalSnacks);
  elements.adjustmentRules.innerHTML = renderBulletSection("Adjustment rules after 2 weeks", state.data.adjustmentRules);
  elements.references.innerHTML = renderBulletSection("References and rationale", state.data.references);
  renderSubstitutions();
  renderChecklistSection(elements.groceryList, "Grocery list for 7 days", state.data.groceryList, STORAGE_KEYS.groceries);
  renderChecklistSection(elements.mealPrep, "Meal prep plan", state.data.mealPrepPlan, STORAGE_KEYS.mealPrep);
}

function render() {
  renderDayTabs();
  renderDaySummary();
  renderMeals();
}

function renderDayTabs() {
  elements.dayTabs.innerHTML = state.data.days
    .map((day) => {
      const isActive = day.dayNumber === state.selectedDay;
      return `
        <button
          class="day-tab ${isActive ? "is-active" : ""}"
          type="button"
          role="tab"
          aria-selected="${isActive}"
          data-day="${day.dayNumber}"
        >
          <span class="day-tab__weekday">${escapeHtml(WEEKDAY_NAMES[day.dayNumber - 1])}</span>
          <span class="day-tab__day">Day ${day.dayNumber}</span>
        </button>
      `;
    })
    .join("");

  elements.dayTabs.querySelectorAll(".day-tab").forEach((button) => {
    button.addEventListener("click", () => {
      setSelectedDay(Number(button.dataset.day), true);
    });
  });
}

function renderDaySummary() {
  const day = getSelectedDay();
  const weekday = WEEKDAY_NAMES[day.dayNumber - 1];
  elements.selectedDayHeading.textContent = `${weekday} Summary`;
  elements.selectedDaySubtitle.textContent = day.dailyTarget;
  elements.mealsHeading.textContent = `Meals for ${weekday}`;

  const calories = extractRange(day.dailyTarget, /(\d{1,3},\d{3}-\d{1,3},\d{3} kcal)/);
  const protein = extractRange(day.dailyTarget, /(\d{2,3}-\d{2,3} g protein)/);
  const fibre = extractRange(day.dailyTarget, /(\d+\+ g fibre)/);

  const metrics = [
    {
      type: "calories",
      label: "Calories",
      value: calories,
      meta: "Daily target",
      fill: 88,
    },
    {
      type: "protein",
      label: "Protein",
      value: protein,
      meta: "Daily target",
      fill: 84,
    },
    {
      type: "fibre",
      label: "Fibre",
      value: fibre,
      meta: "Daily target",
      fill: 78,
    },
    {
      type: "meals",
      label: "Meals",
      value: `${day.meals.length}`,
      meta: "Meals in the plan",
      fill: 100,
    },
  ];

  elements.summaryGrid.innerHTML = metrics
    .map(
      (metric) => `
        <article class="metric-card metric-card--${metric.type}">
          <div class="metric-card__label">${escapeHtml(metric.label)}</div>
          <div class="metric-card__value">${escapeHtml(metric.value)}</div>
          <div class="metric-card__meta">${escapeHtml(metric.meta)}</div>
          <div class="metric-card__bar"><div class="metric-card__fill" style="width:${metric.fill}%"></div></div>
        </article>
      `,
    )
    .join("");
}

function renderMeals() {
  const day = getSelectedDay();
  const matches = day.meals.filter((meal) => mealMatchesFilters(meal, state.searchTerm, state.selectedTag));
  if (state.selectedMealIndex >= matches.length) state.selectedMealIndex = 0;

  elements.resultsMeta.textContent = `${matches.length} of ${day.meals.length} meals shown`;

  if (!matches.length) {
    elements.dayContent.innerHTML = `<div class="empty-state">No meals match the current search and protein filter for ${escapeHtml(
      WEEKDAY_NAMES[day.dayNumber - 1],
    )}.</div>`;
    elements.mealDetailTitle.textContent = "Recipe details";
    elements.mealDetailSubtitle.textContent = "Select a different filter to view meals.";
    elements.mealDetailBody.innerHTML = "";
    elements.mealVisual.innerHTML = "";
    return;
  }

  elements.dayContent.innerHTML = matches
    .map((meal, index) => {
      const isSelected = index === state.selectedMealIndex;
      return `
        <article class="meal-card ${isSelected ? "is-selected" : ""}" tabindex="0" data-meal-index="${index}">
          <div class="meal-card__top">
            <div>
              <div class="meal-card__label">${escapeHtml(meal.mealLabel)}</div>
              <div class="kicker">${escapeHtml(meal.title)}</div>
            </div>
            <div class="tag">${isSelected ? "Selected" : "Open"}</div>
          </div>
          <div class="meal-card__visual" aria-hidden="true"></div>
          <ul class="meal-card__quicklist">
            ${meal.ingredients.slice(0, 3).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
          </ul>
          <div class="nutrition-badges">
            <span class="nutrition-badge">${escapeHtml(meal.approxNutrition.calories)}</span>
            <span class="nutrition-badge">${escapeHtml(meal.approxNutrition.protein)}</span>
            <span class="nutrition-badge">${escapeHtml(meal.approxNutrition.fibre)}</span>
          </div>
        </article>
      `;
    })
    .join("");

  elements.dayContent.querySelectorAll(".meal-card").forEach((card) => {
    const selectCard = () => {
      state.selectedMealIndex = Number(card.dataset.mealIndex);
      renderMeals();
    };

    card.addEventListener("click", selectCard);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectCard();
      }
    });
  });

  renderSelectedMealDetail(matches[state.selectedMealIndex], day);
}

function renderSelectedMealDetail(meal, day) {
  elements.mealDetailTitle.textContent = `${meal.mealLabel}: ${meal.title}`;
  elements.mealDetailSubtitle.textContent = `${WEEKDAY_NAMES[day.dayNumber - 1]} • ${meal.portion}`;
  elements.markSelected.textContent = `${meal.mealLabel} selected`;

  const showDetails = state.viewMode === "detail";
  elements.detailToggle.textContent = showDetails ? "Hide details" : "Show details";

  elements.mealDetailBody.innerHTML = `
    <section class="detail-block">
      <div class="nutrition-badges">
        <span class="nutrition-badge">${escapeHtml(meal.approxNutrition.calories)}</span>
        <span class="nutrition-badge">${escapeHtml(meal.approxNutrition.protein)}</span>
        <span class="nutrition-badge">${escapeHtml(meal.approxNutrition.fibre)}</span>
      </div>
      <div class="tag-list">
        ${meal.tags.map((tag) => `<span class="tag">${escapeHtml(formatTagLabel(tag))}</span>`).join("")}
      </div>
    </section>

    <section class="detail-block" data-detail-block ${showDetails ? "" : "hidden"}>
      <h3>Ingredients</h3>
      <ul class="bullet-list">
        ${meal.ingredients.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </section>

    <section class="detail-block" data-detail-block ${showDetails ? "" : "hidden"}>
      <h3>Steps</h3>
      <ol class="detail-steps">
        ${meal.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
      </ol>
    </section>

    <section class="detail-block" data-detail-block ${showDetails ? "" : "hidden"}>
      <h3>Notes</h3>
      <p>${escapeHtml(meal.notes)}</p>
    </section>
  `;

  elements.mealVisual.innerHTML = `
    <div class="visual-card__label">
      <span class="visual-card__badge">${escapeHtml(meal.mealLabel)}</span>
      <h3>${escapeHtml(meal.title)}</h3>
      <p>${escapeHtml(meal.portion)}</p>
      <p>${escapeHtml(day.dailyTarget)}</p>
    </div>
  `;
}

function renderSubstitutions() {
  const rows = state.data.substitutions
    .map(
      (item) => `
        <tr>
          <td><strong>${escapeHtml(item.insteadOf)}</strong></td>
          <td>${escapeHtml(item.use)}</td>
          <td>${escapeHtml(item.portionGuide)}</td>
        </tr>
      `,
    )
    .join("");

  elements.substitutions.innerHTML = `
    <div class="section-heading section-heading--compact">
      <div>
        <h3>Substitutions</h3>
        <p>Quick reference from the PDF.</p>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Instead of</th>
            <th>Use</th>
            <th>Portion guide</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function renderChecklistSection(container, title, items, storageKey) {
  const saved = new Set(loadChecklistState(storageKey));
  const checklistId = storageKey.replace(/[^a-z0-9]/gi, "-");

  container.innerHTML = `
    <div class="section-heading section-heading--compact">
      <div>
        <h3>${escapeHtml(title)}</h3>
        <p>Saved in this browser.</p>
      </div>
    </div>
    <ul class="checklist">
      ${items
        .map((item, index) => {
          const itemId = `${checklistId}-${index}`;
          return `
            <li>
              <input id="${itemId}" type="checkbox" ${saved.has(index) ? "checked" : ""} data-index="${index}" />
              <label for="${itemId}">${escapeHtml(item)}</label>
            </li>
          `;
        })
        .join("")}
    </ul>
  `;

  container.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const indices = [...container.querySelectorAll('input[type="checkbox"]:checked')].map((input) =>
        Number(input.dataset.index),
      );
      localStorage.setItem(storageKey, JSON.stringify(indices));
    });
  });
}

function renderBulletSection(title, items) {
  return `
    <div class="section-heading section-heading--compact">
      <div>
        <h3>${escapeHtml(title)}</h3>
      </div>
    </div>
    <ul class="bullet-list">
      ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
    </ul>
  `;
}

function getSelectedDay() {
  return state.data.days.find((entry) => entry.dayNumber === state.selectedDay) ?? state.data.days[0];
}

function mealMatchesFilters(meal, searchTerm, selectedTag) {
  const matchesTag = selectedTag === "all" || meal.tags.includes(selectedTag);
  if (!matchesTag) return false;
  if (!searchTerm) return true;

  const haystack = [meal.title, meal.portion, meal.notes, ...meal.ingredients, ...meal.steps, ...meal.tags]
    .join(" ")
    .toLowerCase();

  return haystack.includes(searchTerm);
}

function syncDayFromHash() {
  const matched = window.location.hash.match(/^#day-(\d)$/);
  if (matched) state.selectedDay = Number(matched[1]);
}

function handleHashChange() {
  const previousDay = state.selectedDay;
  syncDayFromHash();
  if (previousDay !== state.selectedDay) {
    state.selectedMealIndex = 0;
    render();
  }
}

function setSelectedDay(dayNumber, updateHash) {
  state.selectedDay = dayNumber;
  state.selectedMealIndex = 0;
  render();
  if (updateHash) {
    window.location.hash = `day-${dayNumber}`;
  }
}

function extractRange(text, regex) {
  return text.match(regex)?.[1] ?? text;
}

function loadChecklistState(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function formatTagLabel(value) {
  const labels = {
    "yogurt-cottage-cheese": "Yogurt/Cottage Cheese",
    "lentils-beans": "Lentils/Beans",
    "beef-turkey": "Beef/Turkey",
  };
  return labels[value] ?? value.replaceAll("-", " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
