<script>
  // Two kinds of lock: a password, which encrypts everything, or a PIN, which only hides it. One at a time.
  import { link } from './store.svelte.js';
  import PinForm from './PinForm.svelte';
  import PasswordForm from './PasswordForm.svelte';
</script>

{#if link.lock === 'password'}<PasswordForm />
{:else}
  <h3>PIN</h3><PinForm />
  <div class="other" id="password"><h3>Password</h3>{#if link.keeps}<PasswordForm />{:else}<p class="muted small">Encrypting what's saved needs version 0.50 or newer of the extension. Chrome updates it by itself once it's out.</p>{/if}</div>
{/if}

<style> h3 { font-size: 15px; margin: 0 0 8px; } .other { border-top: 1px solid var(--line); margin-top: 18px; padding-top: 16px; } </style>
