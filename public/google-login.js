// Google Identity Services is loaded only in this dedicated document.
// No conversation, email field, chat URL or session state is sent to the frame.
if (parent !== window) {
  const origin = location.origin
  const notify = (type, credential) => parent.postMessage({ type, credential }, origin)
  const host = document.querySelector('#signin')
  let started = false
  addEventListener('message', (event) => {
    if (started || event.source !== parent || event.origin !== origin || event.data?.type !== 'google:init') return
    started = true
    const { clientId, nonce } = event.data
    const sdk = document.createElement('script')
    sdk.src = 'https://accounts.google.com/gsi/client?hl=id'
    sdk.referrerPolicy = 'origin'
    sdk.onerror = () => notify('google:failed')
    sdk.onload = () => {
      try {
        const identity = window.google.accounts.id
        identity.initialize({
          client_id: clientId,
          nonce,
          ux_mode: 'popup',
          auto_select: false,
          use_fedcm_for_button: true,
          button_auto_select: false,
          callback: (result) => {
            if (typeof result?.credential === 'string') notify('google:verified', result.credential)
            else notify('google:failed')
          },
        })
        let width = 0
        const render = () => {
          const next = Math.min(400, document.documentElement.clientWidth)
          if (!next || width === next) return
          width = next
          host.replaceChildren()
          identity.renderButton(host, {
            type: 'standard',
            size: 'large',
            text: 'continue_with',
            shape: 'pill',
            theme: 'outline',
            locale: 'id',
            width,
            logo_alignment: 'left',
          })
        }
        render()
        if (!host.childElementCount) throw Error('Button unavailable')
        // The iframe already follows the form width. Ignore SDK-driven content resizes.
        window.addEventListener('resize', render)
        notify('google:ready')
      } catch {
        notify('google:failed')
      }
    }
    document.head.appendChild(sdk)
  })
}
