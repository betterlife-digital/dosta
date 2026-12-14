/* Dosta — What if: try changes without touching the real plan (DESIGN.md 4.7). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, F = BR.forms, W = BR.whatif, Charts = BR.charts;
  var MAX_SCENARIOS = 3;
  var draft = { id: null, name: '', changes: [] };
  var evenOutCache = null;

  function find(list, id) { return (list || []).filter(function (x) { return x.id === id; })[0] || null; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function payFrequency(state) {
    var p = BR.engine.primaryIncome(state);
    return p ? p.frequency : 'fortnightly';
  }
  function country(state) { return state.settings.country || 'NZ'; }
  function undoAction() { return { label: t('common.undo'), onClick: function () { BR.store.undo(); } }; }
  function rerender() { BR.router.render({ keepFocus: true }); }

  function section(id, title) {
    return h('section', { class: 'section', 'aria-labelledby': id },
      h('h2', { id: id, class: 'section-title', text: title }));
  }

  // ---------- The draft ----------

  function sameTarget(a, b) {
    if (a.type !== b.type) return false;
    if (a.type === 'removeBill' || a.type === 'billAmount' || a.type === 'billDay') return a.billId === b.billId;
    if (a.type === 'payAmount') return a.incomeId === b.incomeId;
    if (a.type === 'everydayAmount') return a.itemId === b.itemId;
    if (a.type === 'addBill') return false;
    return true; // pauseGoals, essentialsOnly
  }

  function setChanges(changes) {
    draft.changes = changes;
    evenOutCache = null;
    rerender();
  }

  function addChange(change) {
    setChanges(draft.changes.filter(function (c) { return !sameTarget(c, change); }).concat([change]));
  }

  function removeChangeAt(index) {
    var list = draft.changes.slice();
    list.splice(index, 1);
    setChanges(list);
  }

  function hasType(type) { return draft.changes.some(function (c) { return c.type === type; }); }

  function toggleType(type, on) {
    if (on) addChange({ type: type });
    else setChanges(draft.changes.filter(function (c) { return c.type !== type; }));
  }

  function describe(c, state) {
    var item;
    switch (c.type) {
      case 'removeBill':
        item = find(state.bills, c.billId);
        return item ? t('whatif.change.removeBill', { name: item.name }) : t('whatif.change.missing');
      case 'billAmount':
        item = find(state.bills, c.billId);
        return item ? t('whatif.change.billAmount', { name: item.name, from: C.money(item.amountCents), to: C.money(c.amountCents) }) : t('whatif.change.missing');
      case 'billDay':
        item = find(state.bills, c.billId);
        return item ? t('whatif.change.billDay', { name: item.name, day: C.ordinal(c.day) }) : t('whatif.change.missing');
      case 'addBill':
        return t('whatif.change.addBill', { name: c.bill.name, amount: C.money(c.bill.amountCents), often: t('freq.' + c.bill.frequency).toLowerCase() });
      case 'payAmount':
        item = find(state.incomes, c.incomeId);
        return item ? t('whatif.change.payAmount', { name: item.name, from: C.money(BR.engine.incomeAmount(item)), to: C.money(c.amountCents) }) : t('whatif.change.missing');
      case 'everydayAmount':
        item = find(state.everyday, c.itemId);
        return item ? t('whatif.change.everydayAmount', { name: item.name, from: C.money(item.amountCents), to: C.money(c.amountCents) }) : t('whatif.change.missing');
      case 'pauseGoals':
        return t('whatif.change.pauseGoals');
      case 'essentialsOnly':
        return BR.tn('whatif.change.essentialsOnly', state.bills.filter(function (b) { return b.essential === false; }).length);
      default:
        return '';
    }
  }

  // ---------- Dialogs ----------

  // opts: { title, pickLabel, items: [{ id, label, cents }], withAmount, amountLabel, emptyText, onDone(id, cents) }
  function openPick(opts) {
    if (!opts.items.length) { BR.dom.toast(opts.emptyText); return; }
    var select = F.select('wi-pick', opts.items.map(function (i) { return { value: i.id, label: i.label }; }), opts.items[0].id);
    var amount = opts.withAmount ? C.moneyInput('wi-amount', opts.items[0].cents) : null;
    var err = C.errorEl('wi-amount-error');
    if (amount) {
      select.addEventListener('change', function () {
        var item = find(opts.items, select.value);
        // Written the way the amount box expects it: 45,00 where the decimal mark is a comma, 1500 for the vatu.
        if (item) amount.value = BR.money.toInput(item.cents, BR.store.get().settings.currency);
      });
    }
    var body = [C.field({ id: 'wi-pick', label: opts.pickLabel, input: select })];
    if (amount) body.push(C.field({ id: 'wi-amount', label: opts.amountLabel, input: amount, errorEl: err }));
    BR.dom.dialog({
      title: opts.title,
      body: body,
      actions: [
        { label: t('common.cancel') },
        {
          label: t('whatif.tryIt'), primary: true,
          onClick: function () {
            var cents = null;
            if (amount) {
              var r = BR.money.parse(amount.value);
              if (!r.ok) { C.showError(amount, err, r.message); return false; }
              cents = r.cents;
            }
            opts.onDone(select.value, cents);
          }
        }
      ]
    });
  }

  function openAddBill(state, today) {
    var form = F.billFields(null, { today: today, payFrequency: payFrequency(state), country: country(state) });
    BR.dom.dialog({
      title: t('whatif.addBillTitle'),
      body: [form.el],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('whatif.tryIt'), primary: true,
          onClick: function () {
            var r = form.read();
            if (!r.ok) return false;
            addChange({ type: 'addBill', bill: r.value });
          }
        }
      ]
    });
  }

  function confirmApply(state, today) {
    BR.dom.dialog({
      title: t('whatif.apply.title'),
      body: [
        h('p', { text: t('whatif.apply.text') }),
        h('ul', {}, draft.changes.map(function (c) { return h('li', { text: describe(c, state) }); }))
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('whatif.apply.confirm'), primary: true,
          onClick: function () {
            var changes = draft.changes.slice();
            BR.store.snapshotNow('beforeWhatIf');
            var r = BR.store.update(function (d) {
              var next = W.apply(d, changes, today);
              d.bills = next.bills;
              d.incomes = next.incomes;
              d.everyday = next.everyday;
              d.goals = next.goals;
            }, { label: 'whatif' });
            if (!r.ok) { BR.dom.toast(t('whatif.apply.failed')); return; }
            draft = { id: null, name: '', changes: [] };
            evenOutCache = null;
            rerender();
            BR.dom.toast(t('whatif.apply.done'), undoAction());
          }
        }
      ]
    });
  }

  function openSave(state) {
    var list = state.scenarios || [];
    if (!draft.id && list.length >= MAX_SCENARIOS) { BR.dom.toast(t('whatif.saved.full')); return; }
    var name = F.textInput('wi-name', draft.name || t('whatif.saved.defaultName', { n: list.length + 1 }), { maxlength: '80' });
    var err = C.errorEl('wi-name-error');
    BR.dom.dialog({
      title: t('whatif.saved.saveTitle'),
      body: [C.field({ id: 'wi-name', label: t('whatif.saved.name'), input: name, errorEl: err })],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var value = name.value.trim();
            if (!value) { C.showError(name, err, t('error.nameRequired')); return false; }
            var id = draft.id || BR.store.newId('scn');
            var scenario = { id: id, name: value, changes: clone(draft.changes) };
            BR.store.update(function (d) {
              var found = false;
              d.scenarios = (d.scenarios || []).map(function (x) {
                if (x.id === id) { found = true; return scenario; }
                return x;
              });
              if (!found) d.scenarios.push(scenario);
            }, { label: 'scenario' });
            draft.id = id;
            draft.name = value;
            rerender();
            BR.dom.toast(t('whatif.saved.saved', { name: value }));
          }
        }
      ]
    });
  }

  function deleteScenario(sc) {
    BR.store.update(function (d) {
      d.scenarios = (d.scenarios || []).filter(function (x) { return x.id !== sc.id; });
    }, { label: 'scenario' });
    if (draft.id === sc.id) {
      draft.id = null;
      draft.name = '';
      rerender();
    }
    BR.dom.toast(t('whatif.saved.deleted', { name: sc.name }), undoAction());
  }

  // ---------- Sections ----------

  function actionButton(id, label, onClick) {
    return h('button', { type: 'button', id: id, class: 'btn btn-secondary', text: label, onclick: function () { onClick(); } });
  }

  function toggleRow(id, type, label) {
    var input = h('input', {
      type: 'checkbox', id: id, checked: hasType(type),
      onchange: function (e) { toggleType(type, e.target.checked); }
    });
    return C.checkboxRow(input, label);
  }

  function trySection(state, today) {
    var sec = section('wi-try', t('whatif.tryTitle'));
    var bills = state.bills.map(function (b) {
      return { id: b.id, label: b.name + ' \u00b7 ' + C.money(b.amountCents), cents: b.amountCents };
    });
    var incomes = state.incomes.map(function (i) {
      var amount = BR.engine.incomeAmount(i);
      return { id: i.id, label: i.name + ' \u00b7 ' + C.money(amount), cents: amount };
    });
    var everyday = state.everyday.map(function (e) {
      return { id: e.id, label: e.name + ' \u00b7 ' + C.money(e.amountCents), cents: e.amountCents };
    });

    sec.appendChild(h('div', { class: 'button-row' },
      actionButton('wi-remove-bill', t('whatif.action.removeBill'), function () {
        openPick({
          title: t('whatif.removeTitle'), pickLabel: t('whatif.pickBill'), items: bills, emptyText: t('whatif.noBills'),
          onDone: function (id) { addChange({ type: 'removeBill', billId: id }); }
        });
      }),
      actionButton('wi-bill-amount', t('whatif.action.billAmount'), function () {
        openPick({
          title: t('whatif.amountTitle'), pickLabel: t('whatif.pickBill'), items: bills, emptyText: t('whatif.noBills'),
          withAmount: true, amountLabel: t('whatif.newAmount'),
          onDone: function (id, cents) { addChange({ type: 'billAmount', billId: id, amountCents: cents }); }
        });
      }),
      actionButton('wi-add-bill', t('whatif.action.addBill'), function () { openAddBill(state, today); }),
      actionButton('wi-pay', t('whatif.action.payAmount'), function () {
        openPick({
          title: t('whatif.payTitle'), pickLabel: t('whatif.pickIncome'), items: incomes, emptyText: '',
          withAmount: true, amountLabel: t('whatif.newAmount'),
          onDone: function (id, cents) { addChange({ type: 'payAmount', incomeId: id, amountCents: cents }); }
        });
      }),
      actionButton('wi-everyday', t('whatif.action.everydayAmount'), function () {
        openPick({
          title: t('whatif.everydayTitle'), pickLabel: t('whatif.pickEveryday'), items: everyday, emptyText: t('whatif.noEveryday'),
          withAmount: true, amountLabel: t('whatif.newAmount'),
          onDone: function (id, cents) { addChange({ type: 'everydayAmount', itemId: id, amountCents: cents }); }
        });
      })));

    var toggles = h('div', { class: 'toggles' });
    if (state.goals.some(function (g) { return !g.paused; })) {
      toggles.appendChild(toggleRow('wi-pause-goals', 'pauseGoals', t('whatif.toggle.pauseGoals')));
    }
    if (state.bills.some(function (b) { return b.essential === false; })) {
      toggles.appendChild(toggleRow('wi-essentials', 'essentialsOnly', t('whatif.toggle.essentialsOnly')));
    }
    if (toggles.childNodes.length) sec.appendChild(toggles);
    return sec;
  }

  function changesSection(state) {
    var sec = section('wi-changes', t('whatif.changesTitle'));
    if (!draft.changes.length) {
      sec.appendChild(h('p', { class: 'muted', text: t('whatif.changesEmpty') }));
      return sec;
    }
    sec.appendChild(h('ul', { class: 'change-list' }, draft.changes.map(function (c, i) {
      var text = describe(c, state);
      return h('li', { class: 'change-item' },
        h('span', { text: text }),
        h('button', {
          type: 'button', id: 'wi-remove-' + i, class: 'btn-link', text: t('whatif.remove'),
          'aria-label': t('whatif.removeLabel', { change: text }),
          onclick: function () { removeChangeAt(i); }
        }));
    })));
    sec.appendChild(h('button', {
      type: 'button', id: 'wi-clear', class: 'btn btn-secondary btn-small', text: t('whatif.clearAll'),
      onclick: function () { setChanges([]); }
    }));
    return sec;
  }

  function diffText(d, whole) {
    if (Math.abs(d) < 0.5) return t('whatif.noChange');
    return (d > 0 ? '+' : '\u2212') + C.money(Math.abs(d), { whole: whole });
  }

  function results(state, alt, today, period) {
    var p0 = BR.engine.plan(state, today);
    var p1 = BR.engine.plan(alt, today);
    if (!p0.ok || !p1.ok) return null;
    var h0 = BR.insights.planHealth(state, today);
    var h1 = BR.insights.planHealth(alt, today);
    var rows = [{ label: t('whatif.row.free', { period: period }), money: true, now: p0.freePerPeriodCents, alt: p1.freePerPeriodCents }];
    if (p0.mode === 'balance' && p1.mode === 'balance') {
      rows.push({ label: t('whatif.row.daily'), money: true, whole: true, now: p0.dailyWholeCents, alt: p1.dailyWholeCents });
      var l0 = Charts.lowestPoint(Charts.projection(p0, state));
      var l1 = Charts.lowestPoint(Charts.projection(p1, alt));
      if (l0 && l1) {
        rows.push({
          label: t('whatif.row.lowest'), money: true, whole: true, now: l0.cents, alt: l1.cents,
          nowNote: Charts.dateLabel(l0.date), altNote: Charts.dateLabel(l1.date)
        });
      }
    }
    rows.push({ label: t('whatif.row.year'), money: true, now: h0.surplusCents, alt: h1.surplusCents });
    rows.push({ label: t('whatif.row.status'), nowText: t('status.' + p0.status), altText: t('status.' + p1.status) });
    return { rows: rows, plan: p1 };
  }

  // data-label and the roles: on phones each row shows as a small card (responsive.css).
  function compareTable(rows) {
    var now = t('whatif.col.now'), alt = t('whatif.col.whatif'), diff = t('whatif.col.diff');
    function cell(label, cls, content, note) {
      return h('td', { role: 'cell', class: cls, 'data-label': label }, content, note || null);
    }
    return h('div', { class: 'table-wrap' },
      h('table', { class: 'data-table compare table-stack table-stack--3', role: 'table' },
        h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' },
          h('th', { scope: 'col', role: 'columnheader', text: '' }),
          h('th', { scope: 'col', role: 'columnheader', class: 'num', text: now }),
          h('th', { scope: 'col', role: 'columnheader', class: 'num', text: alt }),
          h('th', { scope: 'col', role: 'columnheader', class: 'num', text: diff }))),
        h('tbody', { role: 'rowgroup' }, rows.map(function (r) {
          var cells;
          if (r.money) {
            var d = r.now - r.alt === 0 ? 0 : r.alt - r.now;
            cells = [
              cell(now, 'num', C.money(r.now, { whole: r.whole }), r.nowNote ? h('span', { class: 'cell-note', text: r.nowNote }) : null),
              cell(alt, 'num', C.money(r.alt, { whole: r.whole }), r.altNote ? h('span', { class: 'cell-note', text: r.altNote }) : null),
              cell(diff, 'num' + (d > 0.5 ? ' is-better' : d < -0.5 ? ' is-worse' : ''), diffText(d, r.whole))
            ];
          } else {
            cells = [
              cell(now, 'num', r.nowText),
              cell(alt, 'num', r.altText),
              cell(diff, 'num', r.nowText === r.altText ? t('whatif.noChange') : '')
            ];
          }
          return h('tr', { role: 'row' }, h('th', { scope: 'row', role: 'rowheader', text: r.label }), cells);
        }))));
  }

  function evenOutSection(state, alt, today, primary) {
    var period = C.periodWord(primary.frequency);
    var sec = section('wi-even', t('whatif.even.title.' + primary.frequency));
    sec.appendChild(h('p', { text: t('whatif.even.text') }));
    var key = JSON.stringify([draft.changes, state.bills, state.incomes, state.everyday, state.goals, state.balance, state.settings.bufferCents]);

    if (evenOutCache && evenOutCache.key === key) {
      var list = evenOutCache.suggestions;
      if (!list.length) {
        sec.appendChild(h('p', { class: 'muted', text: t('whatif.even.none') }));
      } else {
        sec.appendChild(h('ul', { class: 'even-list' }, list.map(function (s, i) {
          var original = find(state.bills, s.billId);
          var text = t('whatif.even.item', {
            name: s.name, from: C.ordinal(s.fromDay), to: C.ordinal(s.toDay),
            gain: C.money(s.gainCents), period: period
          }) + (original && original.dateCanChange ? '' : ' ' + t('whatif.even.ifAllowed'));
          return h('li', { class: 'even-item' },
            h('span', { text: text }),
            h('button', {
              type: 'button', id: 'wi-even-try-' + i, class: 'btn btn-secondary btn-small', text: t('whatif.tryIt'),
              onclick: function () { addChange({ type: 'billDay', billId: s.billId, day: s.toDay }); }
            }));
        })));
      }
      return sec;
    }

    var button = h('button', {
      type: 'button', id: 'btn-even-out', class: 'btn btn-secondary', text: t('whatif.even.button'),
      onclick: function () {
        button.disabled = true;
        button.textContent = t('whatif.even.working');
        setTimeout(function () {
          var suggestions = BR.insights.evenOut(W.withAllMovable(alt), today, { minGainCents: 500 });
          evenOutCache = { key: key, suggestions: suggestions };
          rerender();
        }, 30);
      }
    });
    sec.appendChild(button);
    return sec;
  }

  function scenariosSection(state) {
    var sec = section('wi-saved', t('whatif.saved.title'));
    var list = state.scenarios || [];
    if (!list.length) {
      sec.appendChild(h('p', { class: 'muted', text: t('whatif.saved.empty') }));
      return sec;
    }
    sec.appendChild(h('ul', { class: 'scenario-list' }, list.map(function (sc) {
      return h('li', { class: 'scenario-item' },
        h('span', { text: t('whatif.saved.item', { name: sc.name, n: (sc.changes || []).length }) }),
        h('span', { class: 'button-row' },
          h('button', {
            type: 'button', id: 'wi-open-' + sc.id, class: 'btn btn-secondary btn-small', text: t('whatif.saved.open'),
            'aria-label': t('whatif.saved.openLabel', { name: sc.name }),
            onclick: function () {
              draft = { id: sc.id, name: sc.name, changes: clone(sc.changes || []) };
              evenOutCache = null;
              rerender();
              BR.dom.toast(t('whatif.saved.opened', { name: sc.name }));
            }
          }),
          h('button', {
            type: 'button', id: 'wi-delete-' + sc.id, class: 'btn btn-secondary btn-small', text: t('whatif.saved.delete'),
            'aria-label': t('whatif.saved.deleteLabel', { name: sc.name }),
            onclick: function () { deleteScenario(sc); }
          })));
    })));
    return sec;
  }

  // ---------- Route ----------

  function render(root, ctx) {
    var state = ctx.state, today = ctx.today;
    var page = h('div', { class: 'page-wide whatif' },
      h('h1', { text: t('nav.whatif') }),
      h('p', { class: 'lead page-lead', text: t('whatif.lead') }));
    root.appendChild(page);

    var primary = BR.engine.primaryIncome(state);
    if (!primary) return;
    var period = C.periodWord(primary.frequency);
    var alt = W.apply(state, draft.changes, today);

    if (draft.id) page.appendChild(C.notice(t('whatif.editing', { name: draft.name })));
    page.appendChild(trySection(state, today));
    page.appendChild(changesSection(state));

    if (draft.changes.length) {
      var res = results(state, alt, today, period);
      if (res) {
        var sec = section('wi-result', t('whatif.resultTitle'));
        sec.appendChild(h('p', { class: 'whatif-headline', text: t('whatif.withChanges', { headline: C.headline(res.plan, alt) }) }));
        sec.appendChild(compareTable(res.rows));
        sec.appendChild(h('div', { class: 'button-row whatif-actions' },
          h('button', {
            type: 'button', id: 'wi-apply', class: 'btn btn-primary', text: t('whatif.applyButton'),
            onclick: function () { confirmApply(state, today); }
          }),
          h('button', {
            type: 'button', id: 'wi-save', class: 'btn btn-secondary', text: t('whatif.saveButton'),
            onclick: function () { openSave(state); }
          })));
        page.appendChild(sec);
      }
    }

    page.appendChild(evenOutSection(state, alt, today, primary));
    page.appendChild(scenariosSection(state));
  }

  BR.router.register('whatif', { title: function () { return t('nav.whatif'); }, render: render });
})(window.BR);