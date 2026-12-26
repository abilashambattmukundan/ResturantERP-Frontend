# Voice recognition device acceptance

## Automated contract coverage

The Waiter and Kitchen parsers have locale-scoped catalogue alias tests for English, Malayalam, Tamil, Telugu, Kannada, Hindi, German, French, Spanish and Arabic. They prove parsing when a transcript is supplied. They do not prove that a browser's speech service recognizes real speakers or accents.

## Required real-device run

Run this checklist on the actual restaurant devices and record the evidence in the release ticket. Use the restaurant's production menu aliases, not only sample products.

| Locale | Required test phrase | Device / browser | Speaker and accent | Kitchen noise | Exact transcript | Correct menu / ticket | Result |
|---|---|---|---|---|---|---|---|
| en-IN | Two cappuccinos | | | | | | |
| ml-IN | രണ്ട് കാപ്പുച്ചിനോ | | | | | | |
| ta-IN | இரண்டு கப்புச்சினோ | | | | | | |
| te-IN | రెండు కాపుచినో | | | | | | |
| kn-IN | ಎರಡು ಕ್ಯಾಪುಚಿನೋ | | | | | | |
| hi-IN | दो कैपुचीनो | | | | | | |
| de-DE | Zwei Milchkaffee | | | | | | |
| fr-FR | Deux cafés cappuccino | | | | | | |
| es-ES | Dos capuchinos | | | | | | |
| ar-SA | اثنان كابتشينو | | | | | | |

For each locale, test at least three speakers where available, including different regional accents. Repeat each command five times in a quiet room and five times with normal kitchen background noise. Record microphone permission, browser version, operating system, network state, transcript, selected menu match and operator corrections.

Kitchen tests must include Start preparing, Mark ready and Hand over, a duplicate product on two orders, a wrong order number, an invalid state transition and a deliberate no-match phrase. Confirm no ticket changes before the operator explicitly confirms the preview.

A locale is not accepted merely because its option appears in the selector or the parser unit test passes. A browser/device combination that lacks speech recognition for that locale must be documented as unsupported and use manual controls.
