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
  shoppingPlanner: "diet-plan-shopping-planner-v1",
};

const elements = {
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
  mealDetailLayout: document.querySelector(".meal-detail-layout"),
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
  const { howToUse, plateRule, weeklyOverview } = state.data;

  elements.howToUse.innerHTML = renderBulletSection("How to use this plan", howToUse, "spark");
  elements.plateRule.innerHTML = renderBulletSection("Plate Rule", plateRule, "plate");

  elements.weeklyOverviewBody.innerHTML = weeklyOverview
    .map(
      (row) => `
        <article class="week-card">
          <div class="week-card__top">
            <div class="week-card__icon" aria-hidden="true">${renderIcon("calendar")}</div>
            <div>
              <h4>${escapeHtml(WEEKDAY_NAMES[row.dayNumber - 1])}</h4>
              <p>Day ${row.dayNumber}</p>
            </div>
          </div>
          <ul class="week-card__meals">
            <li>${escapeHtml(row.meal1)}</li>
            <li>${escapeHtml(row.meal2)}</li>
            <li>${escapeHtml(row.meal3)}</li>
          </ul>
          <div class="week-card__target">${escapeHtml(row.dailyTarget)}</div>
        </article>
      `,
    )
    .join("");

  elements.optionalSnacks.innerHTML = renderBulletSection("Optional snacks if hungry", state.data.optionalSnacks, "snack");
  elements.adjustmentRules.innerHTML = renderBulletSection("Adjustment rules after 2 weeks", state.data.adjustmentRules);
  renderSubstitutions();
  renderShoppingPlanner(elements.groceryList, state.data.groceryList);
  renderChecklistSection(elements.mealPrep, "Meal prep plan", state.data.mealPrepPlan, STORAGE_KEYS.mealPrep, "prep");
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
          <span class="day-tab__icon" aria-hidden="true">${renderIcon("calendar")}</span>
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
      meta: "Planned for today",
      fill: 100,
    },
  ];

  elements.summaryGrid.innerHTML = metrics
    .map(
      (metric) => `
        <article class="metric-card metric-card--${metric.type}">
          <div class="metric-card__icon" aria-hidden="true">${renderIcon(metric.type)}</div>
          <div class="metric-card__label">${escapeHtml(metric.label)}</div>
          <div class="metric-card__value">${escapeHtml(metric.value)}</div>
          <div class="metric-card__meta">${escapeHtml(metric.meta)}</div>
          <div class="metric-card__status">${metric.type === "meals" ? "Ready" : "On track"}</div>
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
  elements.dayContent.classList.toggle("has-selection", matches.length > 1);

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
          <div class="meal-card__visual" aria-hidden="true">
            <img
              src="${escapeHtml(getMealImagePath(day.dayNumber, index + 1))}"
              alt=""
              loading="lazy"
              onerror="this.style.display='none';this.parentElement.classList.add('is-fallback')"
            />
            <div class="meal-card__fallback-icon" aria-hidden="true">${renderIcon("meal")}</div>
          </div>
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
  elements.mealDetailLayout.classList.toggle("is-compact", !showDetails);
  elements.detailToggle.textContent = showDetails ? "Hide details" : "Show details";
  pulseElement(elements.mealDetailBody, "is-refreshing");
  pulseElement(elements.mealVisual, "is-refreshing");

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
      <div class="notes-callout">
        <div class="notes-callout__icon" aria-hidden="true">${renderIcon("spark")}</div>
        <p>${escapeHtml(meal.notes)}</p>
      </div>
    </section>
  `;

  elements.mealVisual.innerHTML = `
    <div class="visual-card__content">
      <img
        src="${escapeHtml(getMealImagePath(day.dayNumber, state.selectedMealIndex + 1))}"
        alt="${escapeHtml(meal.title)}"
        loading="lazy"
        onerror="this.style.display='none';this.parentElement.classList.add('is-fallback')"
      />
      <div class="visual-card__fallback-icon" aria-hidden="true">${renderIcon("meal")}</div>
      <div class="visual-card__label">
        <span class="visual-card__badge">${escapeHtml(meal.mealLabel)}</span>
        <h3>${escapeHtml(meal.title)}</h3>
        <p>${escapeHtml(meal.portion)}</p>
        <p>${escapeHtml(day.dailyTarget)}</p>
      </div>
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

function renderChecklistSection(container, title, items, storageKey, iconName) {
  const saved = new Set(loadChecklistState(storageKey));
  const checklistId = storageKey.replace(/[^a-z0-9]/gi, "-");

  container.innerHTML = `
    <div class="section-heading section-heading--compact">
      <div>
        <div class="section-title-icon">
          <span class="section-title-icon__badge" aria-hidden="true">${renderIcon(iconName)}</span>
          <h3>${escapeHtml(title)}</h3>
        </div>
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

function renderShoppingPlanner(container, groceryItems) {
  const groups = groceryItems.map((entry) => {
    const [category, itemsText] = entry.split(":");
    return {
      category: category.trim(),
      items: itemsText
        .split(",")
        .map((item) => item.trim().replace(/\.$/, ""))
        .filter(Boolean),
    };
  });

  const trips = [
    { value: "all", label: "All" },
    { value: "trip-1", label: "Trip 1" },
    { value: "trip-2", label: "Trip 2" },
    { value: "trip-3", label: "Trip 3" },
  ];

  container.innerHTML = `
    <div class="section-heading section-heading--compact">
      <div>
        <div class="section-title-icon">
          <span class="section-title-icon__badge" aria-hidden="true">${renderIcon("grocery")}</span>
          <h3>Grocery list</h3>
        </div>
        <p>Grouped by category and saved by shopping trip.</p>
      </div>
    </div>
    <div class="shopping-toolbar">
      <span class="shopping-toolbar__label">Trip</span>
      <div class="shopping-trip-tabs">
        ${trips
          .map(
            (trip, index) => `
              <label class="shopping-trip-option">
                <input type="radio" name="shopping-trip" value="${trip.value}" ${index === 0 ? "checked" : ""} />
                <span>${trip.label}</span>
              </label>
            `,
          )
          .join("")}
      </div>
    </div>
    <div class="shopping-groups">
      ${groups
        .map(
          (group, groupIndex) => `
            <section class="shopping-group" data-category="${escapeHtml(group.category)}">
              <div class="shopping-group__heading">
                <h4>${escapeHtml(group.category)}</h4>
                <span>${group.items.length} items</span>
              </div>
              <ul class="shopping-list">
                ${group.items
                  .map((item, itemIndex) => {
                    const itemKey = `${groupIndex}-${itemIndex}`;
                    const id = `shopping-${groupIndex}-${itemIndex}`;
                    return `
                      <li>
                        <input id="${id}" type="checkbox" data-item-key="${itemKey}" />
                        <label for="${id}">${escapeHtml(item)}</label>
                      </li>
                    `;
                  })
                  .join("")}
              </ul>
            </section>
          `,
        )
        .join("")}
    </div>
  `;

  const tripInputs = [...container.querySelectorAll('input[name="shopping-trip"]')];
  const itemInputs = [...container.querySelectorAll('.shopping-list input[type="checkbox"]')];

  const applyTripState = (trip) => {
    const saved = loadShoppingPlannerState();
    itemInputs.forEach((input) => {
      const key = input.dataset.itemKey;
      input.disabled = trip === "all";
      if (trip === "all") {
        input.checked = Object.values(saved).some((tripMap) => tripMap?.[key]);
      } else {
        input.checked = Boolean(saved[trip]?.[key]);
      }
    });
  };

  tripInputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (input.checked) applyTripState(input.value);
    });
  });

  itemInputs.forEach((input) => {
    input.addEventListener("change", () => {
      const selectedTrip = tripInputs.find((trip) => trip.checked)?.value ?? "all";
      if (selectedTrip === "all") return;

      const saved = loadShoppingPlannerState();
      saved[selectedTrip] ??= {};
      saved[selectedTrip][input.dataset.itemKey] = input.checked;
      localStorage.setItem(STORAGE_KEYS.shoppingPlanner, JSON.stringify(saved));
    });
  });

  applyTripState("all");
}

function renderBulletSection(title, items, iconName) {
  return `
    <div class="section-heading section-heading--compact">
      <div>
        <div class="section-title-icon">
          <span class="section-title-icon__badge" aria-hidden="true">${renderIcon(iconName)}</span>
          <h3>${escapeHtml(title)}</h3>
        </div>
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

function getMealImagePath(dayNumber, mealNumber) {
  return `assets/meals/day${dayNumber}-meal${mealNumber}.png`;
}

function pulseElement(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  window.setTimeout(() => element.classList.remove(className), 380);
}

function renderIcon(name) {
  const icons = {
    calendar:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5.5" width="17" height="15" rx="2.5"></rect><path d="M8 3.8v3.4M16 3.8v3.4M3.5 9.5h17"></path></svg>',
    calories:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c2.5 2.7 5 5.4 5 9a5 5 0 1 1-10 0c0-1.9.8-3.8 2.3-5.8"></path><path d="M12 10.2c1.3 1.2 2.3 2.4 2.3 3.9A2.3 2.3 0 0 1 12 16.4a2.3 2.3 0 0 1-2.3-2.3c0-1.1.6-2.1 1.6-3"></path></svg>',
    protein:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7.5c0-2 1.7-3.5 4-3.5s4 1.5 4 3.5c0 1.2-.6 2.3-1.6 3.1l-2.4 1.9-2.4-1.9A3.9 3.9 0 0 1 8 7.5Z"></path><path d="M9 13.4 12 11l3 2.4V17a3 3 0 0 1-6 0v-3.6Z"></path></svg>',
    fibre:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 5.5c-6.3.2-10.6 4.2-12 11.5"></path><path d="M9 18.5c6-.3 9.5-4.1 9.5-10.5-4.7.1-8.4 2.4-10.8 6.4"></path><path d="M7.5 13.5c1.1.5 2.4.7 3.7.6"></path></svg>',
    meals:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16"></path><path d="M7 7h10"></path><path d="M6.5 15.5h11A2.5 2.5 0 0 1 20 18v0a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18v0a2.5 2.5 0 0 1 2.5-2.5Z"></path></svg>',
    meal:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16"></path><path d="M7 6.5h10"></path><path d="M6.5 12.5 5 19.5h14l-1.5-7"></path></svg>',
    spark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7Z"></path><path d="M18.5 15.5 19.4 18l2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9Z"></path></svg>',
    plate:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.5"></circle><circle cx="12" cy="12" r="3.2"></circle></svg>',
    prep:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4v7"></path><path d="M12 4v7"></path><path d="M8 8h4"></path><path d="M6 13h10a2 2 0 0 1 2 2v5"></path><path d="M18 14v7"></path></svg>',
    grocery:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="19" r="1.6"></circle><circle cx="17" cy="19" r="1.6"></circle><path d="M4 5h2l1.8 8.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H7.2"></path></svg>',
    snack:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5c0 2-1 3-2.5 4.3A5 5 0 0 0 4 13a5 5 0 0 0 10 0c0-1.5-.5-2.7-1.5-3.9"></path><path d="M14 7c2.7 1.3 6 3.6 6 7.2A4.8 4.8 0 0 1 15.2 19"></path></svg>',
  };
  return icons[name] ?? icons.meal;
}

function loadChecklistState(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadShoppingPlannerState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.shoppingPlanner);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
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
