// A single settlement check. The entered figures stay in this page.
(() => {
  const gbp = new Intl.NumberFormat('en-GB', {style: 'currency', currency: 'GBP'});
  const asPounds = pence => gbp.format(pence / 100);
  function asPence(value) {
    const v = value.trim();
    if (!/^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,2})?$/.test(v)) return null;
    const [pounds, fraction = ''] = v.replace(/,/g, '').split('.');
    return Number(pounds) * 100 + Number(fraction.padEnd(2, '0'));
  }

  for (const check of document.querySelectorAll('[data-payment-check]')) {
    const inputs = Array.from(check.querySelectorAll('input'));
    const result = check.querySelector('[role="status"]');
    const hint = result.textContent;
    const add = check.dataset.paymentCheck === 'add';
    function calculate() {
      const pence = inputs.map(el => asPence(el.value));
      const invalid = pence.indexOf(null);
      inputs.forEach((el, i) => el.setAttribute('aria-invalid', String(i === invalid)));
      if (invalid !== -1) {
        result.textContent = 'Enter a positive amount or zero in each box. Use up to two decimal places, for example 1250.50.';
        inputs[invalid].focus();
        return;
      }
      const [gross, adjustment, bank] = pence;
      const expected = add ? gross + adjustment : gross - adjustment;
      if (expected < 0) {
        result.textContent = 'Deductions exceed the gross amount. Check the statement for refunds or balances brought forward before using this simple check.';
        return;
      }
      const gap = bank - expected;
      result.textContent = 'Expected payment ' + asPounds(expected) + '. ' +
        (gap === 0 ? 'The bank payment matches these figures.' :
          'The bank payment is ' + asPounds(Math.abs(gap)) +
          (gap < 0 ? ' lower. ' : ' higher. ') + check.dataset.followUp);
    }
    check.addEventListener('input', event => {
      event.target.removeAttribute('aria-invalid');
      result.textContent = hint;
    });
    check.addEventListener('keydown', event => {
      if (event.key === 'Enter' && inputs.includes(event.target)) {
        event.preventDefault();
        calculate();
      }
    });
    check.querySelector('[data-calculate]').addEventListener('click', calculate);
    check.querySelector('[data-clear]').addEventListener('click', () => {
      inputs.forEach(el => { el.value = ''; el.removeAttribute('aria-invalid'); });
      result.textContent = hint;
      inputs[0].focus();
    });
    check.hidden = false;
  }
})();
