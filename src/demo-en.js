/* Cleamu – exempeldatans texter på engelska.
   Allt här är fiktivt, precis som i demo.js. Filen har bara texterna. Tider, sidnummer, larmkoder, prioriteter och
   vilket svar som är rätt hämtas ur demo.js, se demoSets i js/02-store.js. I en lista hör texten ihop med raden på
   samma plats i den svenska listan.
   Manualerna för Flow 300, Vac 20 och Aer 5 är skrivna på nytt på engelska, med samma innehåll på samma sidor. Det är
   två påhittade utgåvor av samma manual, inte en översättning som appen gör. Manualerna för Vista M5 och Arc 200 är på
   engelska även i den svenska exempeldatan.
   Varje citat (citat) måste stå ordagrant i manualen. Det kontrolleras av test/validate-demo.js. */
(function () {
  const pages = list => list.map(text => text.replace(/^\n+|\s+$/g, ''));

  /* ---------- 1. Infusionspump ---------- */
  const flowPages = pages([`
Demovia Flow 300
Volumetric infusion pump
Instructions for Use, Rev D

SAMPLE MANUAL. The product and the manufacturer are fictional and the text is written for demonstration.

Contents
1 Intended use and safety, page 2
2 Overview, page 3
3 Getting started, page 4
4 During infusion, page 5
5 Alarms and troubleshooting, page 6
6 Cleaning and disinfection, page 9
7 Maintenance and technical data, page 10`, `
1 Intended use and safety

The Demovia Flow 300 is intended for controlled delivery of infusion fluids to adults and children through infusion sets of type Demovia DF. The pump is to be used by trained healthcare staff only.

WARNING: Always check the set rate and volume against the prescription before starting.
WARNING: Use only infusion sets of type DF. Other sets may give incorrect delivery.
WARNING: The pump does not replace supervision of the patient. Check the infusion site regularly according to local routines.
CAUTION: Do not use the pump in an MR environment or near flammable anaesthetic gases.`, `
2 Overview

Keys
ON/OFF: switches the pump on and off.
START/STOP: starts or pauses the infusion.
SILENCE ALARM: silences the sound for 2 minutes. The alarm message stays on the display.
ARROW KEYS and OK: change and confirm values.
PRIME: fills the set with fluid.

Status lamp
Green flashing: infusion in progress.
Yellow: alarm with low or medium priority.
Red: alarm with high priority. The infusion has been stopped.

The door on the front of the pump protects the channel for the line, the air detector and the pressure sensors.`, `
3 Getting started

3.1 Before use
Check that the pump has been cleaned, that the mains cable is undamaged and that the date on the safety inspection label has not passed.

3.2 Starting the pump
1. Connect the mains cable and check that the mains lamp is lit.
2. Press ON/OFF for one second. The pump performs a self-test for about 10 seconds: all lamps light up and a tone sounds.
3. Check that the display shows SELF-TEST OK.
4. Open the door, place the line in the channel from top to bottom and close the door until it clicks.
5. Fill the set: select PRIME and hold OK until the line is free of air. The set must not be connected to the patient during priming.
6. Enter the rate (ml/h) and volume (ml) as prescribed and confirm with OK.
7. Open the roller clamp and press START. The green lamp flashes during the infusion.`, `
4 During infusion

4.1 Changing the rate
Press an arrow key, enter the new rate and confirm with OK within 10 seconds. The infusion does not need to be stopped.

4.2 Pausing
Press START/STOP. After 2 minutes on pause the pump gives a reminder tone.

4.3 Key lock
Hold OK for 3 seconds to lock the keys. Unlock them in the same way. SILENCE ALARM works even when the keys are locked.

4.4 Battery operation
A fully charged battery lasts about 6 hours at 125 ml/h. A full charge takes 4 hours. Keep the pump connected to the mains when it is not in use.`, `
5 Alarms and troubleshooting

Alarms are shown with an alarm code and an alarm message on the display.

High priority: red lamp and repeated tone. The infusion is stopped.
Medium priority: yellow flashing lamp. The infusion continues.
Low priority: yellow steady lamp.

What to do at an alarm
1. Read the alarm code and the alarm message.
2. Press SILENCE ALARM if the sound needs to be silenced. The sound returns after 2 minutes if the cause remains.
3. Correct the cause according to the table on pages 7 and 8.
4. Press START to continue the infusion.`, `
5.1 Alarm codes

E-07 AIR IN LINE (high priority)
Cause: Air bubbles are passing the air detector or the set is not completely filled.
Action: 1. Close the roller clamp. 2. Disconnect the set from the patient according to local routines and refill it using PRIME. 3. Put the line back, close the door and press START.

E-12 DOOR OPEN (high priority)
Cause: The door is not fully closed or the line is not placed correctly in the channel.
Action: Place the line straight in the channel and close the door until it clicks.

E-23 DOWNSTREAM OCCLUSION (high priority)
Cause: Closed roller clamp, kinked line, closed three-way stopcock or blocked infusion site between the pump and the patient.
Action: 1. Press SILENCE ALARM. 2. Follow the line from the pump to the patient and check clamps, stopcocks and kinks. 3. Clear the blockage. The pump relieves the pressure automatically. 4. Press START. If the alarm returns without a visible blockage: stop the infusion and check the infusion site according to local routines.`, `
5.1 Alarm codes, continued

E-24 UPSTREAM OCCLUSION (high priority)
Cause: Empty container, unvented glass bottle or closed clamp above the pump.
Action: Check the container, the venting and the clamp above the pump. Press START.

E-31 BATTERY LOW (medium priority)
Cause: Less than 30 minutes of operating time remains.
Action: Connect the mains cable. The infusion continues.

E-32 BATTERY EMPTY (high priority)
Cause: The battery is discharged and the pump has stopped.
Action: Connect the mains cable immediately and press START.

E-40 INFUSION COMPLETE (low priority)
Cause: The set volume has been delivered. The pump continues at the keep-vein-open rate.
Action: Change the container or end the infusion as prescribed.

E-90 to E-99 TECHNICAL FAULT (high priority)
Cause: The pump has detected an internal fault during the self-test or during operation.
Action: Note the code, take the pump out of use, label it and contact biomedical engineering. Do not restart the pump on a patient.`, `
6 Cleaning and disinfection

Clean the pump between patients and whenever it is visibly soiled.

1. Switch off the pump and disconnect the mains cable.
2. Wipe all surfaces with a soft cloth dampened with mild detergent.
3. Disinfect with an alcohol-based surface disinfectant, no more than 70 % ethanol or isopropanol.
4. Wipe the inside of the door and the channel with a dampened cotton swab.
5. Let the pump dry for at least 10 minutes with the door open before it is used again.

Do not use chlorine-based products on the display, acetone or abrasive cleaners. Never spray directly on the pump. The pump must not be autoclaved or immersed in liquid.`, `
7 Maintenance and technical data

A safety inspection must be performed every 24 months by a qualified engineer. The battery is replaced every three years.

Technical data
Rate: 0.1 to 1200 ml/h
Accuracy: ± 5 %
Occlusion pressure: three levels, set in the service menu
Weight: 2.1 kg
Ingress protection: IP33

Manufacturer: Demovia Medical AB (fictional company)
Support: support@demovia.example`]);

  /* ---------- 2. Sug ---------- */
  const vacPages = pages([`
Modellia Vac 20
Mobile suction unit
Instructions for Use, Edition 2

SAMPLE MANUAL. The product and the manufacturer are fictional and the text is written for demonstration.

Contents
1 Intended use and safety, page 2
2 Overview, page 3
3 Start-up and function check, page 4
4 Use, page 5
5 Troubleshooting and fault codes, page 6
6 Cleaning and disinfection, page 7
7 Maintenance and technical data, page 8`, `
1 Intended use and safety

The Modellia Vac 20 is a mobile suction unit for suctioning secretions from the airways. The unit is to be used by trained healthcare staff only.

WARNING: Always use a bacterial filter between the collection canister and the pump.
WARNING: Do not use the unit near flammable gases or liquids.
CAUTION: The suction level is set according to local routines. These instructions give no clinical recommendations.`, `
2 Overview

Power switch with green operating lamp.
Vacuum regulator: knob that sets the suction level.
Vacuum gauge: shows the current vacuum in kPa.
Collection canister, 1000 ml, with a lid and a float that shuts off the suction when the canister is full.
Bacterial filter: sits between the canister port marked VACUUM and the pump.
Patient tubing: connects to the port marked PATIENT.
Status lamp: yellow or red lamp together with a fault code on the display.`, `
3 Start-up and function check

Perform the function check before every use and after cleaning.

1. Check that the collection canister is empty and undamaged and that the lid fits tightly.
2. Check that the bacterial filter is dry and sits between the canister and the pump.
3. Connect the patient tubing to the port marked PATIENT.
4. Switch on the power switch. The green lamp lights up.
5. Block the patient tubing with your thumb and turn the regulator to maximum. The gauge must reach at least 75 kPa within 10 seconds.
6. Set the suction level with the regulator according to local routines.
7. Connect the suction catheter.

If the gauge does not reach 75 kPa: see fault code F1 on page 6.`, `
4 Use

Change the collection canister when the level reaches the 800 ml mark. If the canister becomes full, the float shuts off the suction and fault code F3 is shown.

Battery operation
A fully charged battery lasts about 45 minutes. A full charge takes 6 hours. Store the unit connected to the charger so that it is always ready for use.

After use
Switch off the unit, discard single-use items and clean according to section 6.`, `
5 Troubleshooting and fault codes

F1 LOW VACUUM (yellow lamp)
Cause: Leakage at the lid, tubing or canister, or an incorrectly fitted filter.
Action: 1. Press the lid firmly into place. 2. Check that the tubing is connected to the correct ports. 3. Repeat the function check according to section 3.

F2 FILTER BLOCKED (yellow lamp)
Cause: The bacterial filter is damp or clogged.
Action: Replace the bacterial filter. A damp filter must never be reused.

F3 CANISTER FULL (yellow lamp)
Cause: The float has shut off the suction.
Action: Switch off the unit, change the collection canister, check the filter and start again.

F4 BATTERY LOW (yellow flashing lamp)
Cause: Less than 10 minutes of operating time remains.
Action: Connect the charger. The unit can be used while charging.

F5 MOTOR FAULT (red lamp)
Cause: The motor has overheated or liquid has reached the pump.
Action: Switch off the unit immediately, use the backup suction unit, label the unit and contact biomedical engineering. Do not restart the unit.`, `
6 Cleaning and disinfection

1. Switch off the unit and disconnect the charger.
2. Discard the single-use canister, the patient tubing and the suction catheter.
3. Replace the bacterial filter after every patient and always if it has become damp.
4. Wipe the housing with surface disinfectant, 70 % alcohol or an oxidising agent.
5. Empty reusable canisters and run them in a washer-disinfector at 90 °C.
6. Let all parts dry and perform the function check according to section 3.

Never flush liquid into the pump. The unit must not be immersed in liquid.`, `
7 Maintenance and technical data

Service must be performed every 12 months by a qualified engineer.

Technical data
Maximum vacuum: 85 kPa
Flow: 26 litres per minute
Weight: 4.6 kg
Battery time: about 45 minutes

Manufacturer: Modellia Medical AB (fictional company)
Support: service@modellia.example`]);

  /* ---------- 3. Ventilator ---------- */
  const aerPages = pages([`
Testura Aer 5
Intensive care ventilator
Instructions for Use, Version 2.1

SAMPLE MANUAL. The product and the manufacturer are fictional and the text is written for demonstration.

Contents
1 Intended use and safety, page 2
2 Overview, page 3
3 Start-up and pre-use check, page 4
4 During operation, page 5
5 Alarms, page 6
6 Cleaning and disinfection, page 9
7 Maintenance and technical data, page 10`, `
1 Intended use and safety

The Testura Aer 5 is intended for ventilation of adults and children over 10 kg in intensive care. The ventilator is to be used by trained staff only and as prescribed by a physician.

WARNING: A manual resuscitator must always be available at the ventilator.
WARNING: Ventilation settings and alarm limits are set for each patient as prescribed. These instructions give no clinical recommendations.
WARNING: Do not cover the air intake on the back of the ventilator.
CAUTION: Always perform the pre-use check after changing the breathing circuit.`, `
2 Overview

Front
Touchscreen and rotary knob for settings.
SILENCE ALARM key: silences the sound for 2 minutes.
ON/STANDBY key.
Inspiratory port and expiratory port for patient tubing.
Flow sensor at the expiratory port.

Back
Gas connections for oxygen and air, mains connection, air intake with filter and compartment for the spare battery.

The alarm lamp at the top lights red, yellow or turquoise depending on the priority of the alarm.`, `
3 Start-up and pre-use check

1. Connect the mains cable and the gas hoses for oxygen and air. Check that the supply pressure is shown in the green range.
2. Fit the patient tubing, bacterial filters and heat and moisture exchanger or humidifier according to the markings on the ventilator.
3. Press ON/STANDBY.
4. Select Pre-use check and follow the instructions on the screen. Block the Y-piece when the screen asks for it.
5. The test takes about 3 minutes and checks leakage, the flow sensor, the oxygen cell and alarms. All steps must show PASSED.
6. Select the patient category. Ventilation settings and alarm limits are entered as prescribed.
7. The ventilator stays in standby until START VENTILATION is confirmed.

If any step shows FAILED: see section 5.3 on page 8.`, `
4 During operation

4.1 Standby
Press ON/STANDBY and confirm on the screen. In standby no ventilation is given and the alarms are off.

4.2 Screen lock
Press the lock symbol for 2 seconds to lock the screen. SILENCE ALARM works even when the screen is locked.

4.3 Battery operation
The built-in battery lasts about 90 minutes. The spare battery gives about another 90 minutes. The ventilator switches to battery automatically during a power failure and alarm V-230 is shown.`, `
5 Alarms

5.1 Priority
High priority: red lamp and repeated tone.
Medium priority: yellow flashing lamp.
Low priority: turquoise steady lamp.

For all alarms: check the patient first. If the cause cannot be corrected immediately: ventilate manually with the manual resuscitator and call for help according to local routines.

Technical alarms are shown with a code and a message in the alarm field at the top of the screen. The alarm log is opened via Menu > Alarm log.`, `
5.2 Technical alarms

V-201 OXYGEN SUPPLY LOW (high priority)
Cause: The oxygen hose is loose, the wall outlet is closed or the pressure in the central gas supply is low.
Action: 1. Check that the oxygen hose is firmly connected to the wall outlet. 2. Switch to another outlet or to a gas cylinder. 3. If the alarm remains: contact biomedical engineering.

V-204 AIR SUPPLY LOW (medium priority)
Cause: The air hose is loose or the pressure in the central gas supply is low.
Action: Check the air hose and the wall outlet. The ventilator continues with oxygen only until the air supply has been restored.

V-210 CIRCUIT LEAK (medium priority)
Cause: Loose connection, leaking humidifier chamber or damaged tubing.
Action: Check all connections from the ventilator to the Y-piece. Replace the tubing set if any tubing is damaged.

V-215 FLOW SENSOR FAULT (medium priority)
Cause: Moisture or secretions in the flow sensor, or an incorrectly fitted sensor.
Action: Replace the flow sensor or calibrate it via Menu > Calibration > Flow sensor.`, `
5.2 Technical alarms, continued

V-220 OXYGEN CELL NEEDS CALIBRATION (low priority)
Cause: The reading from the oxygen cell deviates.
Action: Calibrate via Menu > Calibration > Oxygen cell. The calibration takes about 2 minutes.

V-230 BATTERY OPERATION (low priority)
Cause: The ventilator is running on battery.
Action: Connect the mains cable when possible.

V-231 BATTERY LOW (high priority)
Cause: Less than 15 minutes of operating time remains.
Action: Connect the mains cable immediately or switch to the spare battery.

V-290 TECHNICAL FAULT (high priority)
Cause: The ventilator has detected an internal fault.
Action: Ventilate the patient manually, replace the ventilator, label the unit OUT OF USE and contact biomedical engineering. The unit must not be used until it has been checked.

5.3 Failed pre-use check
Check tubing and connections and repeat the test once. If the test still fails: do not use the ventilator and contact biomedical engineering.`, `
6 Cleaning and disinfection

1. Put the ventilator in standby, switch it off and disconnect the patient tubing.
2. Discard single-use tubing, bacterial filters and heat and moisture exchangers.
3. Wipe the surfaces of the ventilator with a surface disinfectant containing detergent. Wipe the screen with a damp cloth, do not spray.
4. Remove the expiratory cassette and run it in a washer-disinfector at 90 °C.
5. Place reusable flow sensors in 70 % ethanol for 60 minutes and let them air-dry for 30 minutes. Do not blow them dry with compressed air.
6. Fit clean parts and perform the pre-use check according to section 3.

The expiratory cassette can be autoclaved at 134 °C, no more than 50 times.`, `
7 Maintenance and technical data

Preventive maintenance must be performed every 12 months by a qualified engineer. The oxygen cell is replaced every two years and the batteries every three years.

Technical data
Gas supply: 2.8 to 6.0 bar
Battery time: about 90 minutes, 180 minutes with spare battery
Weight: 9.4 kg
Ingress protection: IP21

Manufacturer: Testura Respiratory AB (fictional company)
Support: support@testura.example`]);

  const manuals = {
    'm-flow300': {
      title: 'Demovia Flow 300, Instructions for Use', fileName: 'Flow300_IFU_RevD_EN.pdf', lang: 'en', pages: flowPages,
      history: [{ note: 'New alarm codes in Rev D: E-40. Removed: none.' }],
      alarms: {
        'E-07': { label: 'AIR IN LINE' }, 'E-12': { label: 'DOOR OPEN' }, 'E-23': { label: 'DOWNSTREAM OCCLUSION' },
        'E-24': { label: 'UPSTREAM OCCLUSION' }, 'E-31': { label: 'BATTERY LOW' }, 'E-32': { label: 'BATTERY EMPTY' },
        'E-40': { label: 'INFUSION COMPLETE' }, 'E-90–E-99': { label: 'TECHNICAL FAULT', rad: 'E-90 to E-99' }
      },
      card: {
        uppstart: { avsnitt: '3.2 Starting the pump', citat: 'Open the door, place the line in the channel from top to bottom and close the door until it clicks.' },
        larm: { 3: { kod: 'E-90 to E-99' } },
        rengoring: { avsnitt: '6 Cleaning and disinfection', citat: 'Disinfect with an alcohol-based surface disinfectant, no more than 70 % ethanol or isopropanol.' }
      }
    },
    'm-vac20': {
      title: 'Modellia Vac 20, Instructions for Use', fileName: 'Vac20_IFU_Ed2_EN.pdf', version: 'Edition 2', lang: 'en', pages: vacPages,
      alarms: {
        'F1': { label: 'LOW VACUUM' }, 'F2': { label: 'FILTER BLOCKED' }, 'F3': { label: 'CANISTER FULL' },
        'F4': { label: 'BATTERY LOW' }, 'F5': { label: 'MOTOR FAULT' }
      },
      card: {
        version: 'Edition 2',
        uppstart: { avsnitt: '3 Start-up and function check', citat: 'The gauge must reach at least 75 kPa within 10 seconds.' },
        rengoring: { avsnitt: '6 Cleaning and disinfection', citat: 'Replace the bacterial filter after every patient and always if it has become damp.' }
      }
    },
    'm-aer5': {
      title: 'Testura Aer 5, Instructions for Use', fileName: 'Aer5_IFU_v2-1_EN.pdf', lang: 'en', pages: aerPages,
      history: [{ note: 'New alarm codes in Version 2.1: V-204, V-220. Removed: none.' }],
      alarms: {
        'V-201': { label: 'OXYGEN SUPPLY LOW' }, 'V-204': { label: 'AIR SUPPLY LOW' }, 'V-210': { label: 'CIRCUIT LEAK' },
        'V-215': { label: 'FLOW SENSOR FAULT' }, 'V-220': { label: 'OXYGEN CELL NEEDS CALIBRATION' }, 'V-230': { label: 'BATTERY OPERATION' },
        'V-231': { label: 'BATTERY LOW' }, 'V-290': { label: 'TECHNICAL FAULT' }
      },
      card: {
        uppstart: { avsnitt: '3 Start-up and pre-use check', citat: 'All steps must show PASSED.' },
        rengoring: { avsnitt: '6 Cleaning and disinfection', citat: 'Remove the expiratory cassette and run it in a washer-disinfector at 90 °C.' }
      }
    }
  };

  /* ---------- Avdelningar, enheter och personal ---------- */
  const DEPT = { 'Avdelning 24': 'Ward 24', 'IVA': 'ICU', 'Akutmottagning': 'Emergency department', 'Operation': 'Operating room' };
  /* Några namn är utbytta, så att de går att läsa och skriva utan å, ä och ö. */
  const NAME = { 'Karin Nyström': 'Karin Nystrom', 'Anna Sjöberg': 'Anna Berglund', 'Emma Wikström': 'Emma Wikman', 'Nils Åkesson': 'Nils Aronsson' };
  const D = window.LOTSA_DEMO, byId = (list, f) => Object.fromEntries(list.map(x => [x.id, f(x)]));
  const mt = { name: 'Biomed on call, Demo Hospital', hours: 'Around the clock' };
  const device = (id, name, hours) => ({ name, dept: DEPT[D.devices.find(d => d.id === id).dept], contacts: { mt, support: { hours } } });
  const devices = {
    flow300: device('flow300', 'Flow 300 infusion pump', 'Weekdays 08:00–17:00'),
    vistam5: device('vistam5', 'Vista M5 patient monitor', 'Weekdays 08:00–16:30'),
    vac20: device('vac20', 'Vac 20 suction unit', 'Weekdays 08:00–16:00'),
    arc200: device('arc200', 'Arc 200 electrosurgical unit', 'Weekdays 07:00–17:00'),
    aer5: device('aer5', 'Aer 5 ventilator', 'Around the clock for ICU customers'),
    cardio12: device('cardio12', 'Cardio 12 ECG machine', 'Weekdays 08:00–16:30')
  };
  const staff = byId(D.staff, x => ({ name: NAME[x.name] || x.name, dept: DEPT[x.dept] }));
  const certs = byId(D.certs, x => ({ name: NAME[x.name] || x.name, dept: DEPT[x.dept], version: x.version === 'Utgåva 2' ? 'Edition 2' : x.version }));

  const tips = {
    't-flow-1': 'Spare DF infusion sets are in the medication room, cabinet 3, shelf 2.',
    't-flow-2': 'Pumps that are not in use should be charging in the charging station in the corridor.',
    't-flow-3': 'If E-23 comes straight after start: check the three-way stopcock closest to the infusion site. That is usually the one that is closed.',
    't-vista-1': "ECG electrodes and children's cuffs are in the ICU storeroom, drawer B4.",
    't-vac-1': 'Spare bacterial filters are in the bottom drawer of the emergency trolley. Tell the coordinator when you take the last one.',
    't-vac-2': 'The night staff do the function check every night and sign the list in the utility room.',
    't-arc-1': 'The footswitch for room 3 is kept on the lower shelf of the trolley. Hang the cable on the hook after cleaning.',
    't-aer-1': 'A test lung and a spare tubing set are in the equipment room at the ICU, shelf V.'
  };

  const flags = {
    'f-vista-1': { q: 'Can I wipe the screen with bleach?', a: 'The manual says that bleach stronger than 0.5 % must not be used on the monitor. [1]', note: 'It is unclear whether our bleach solution is stronger than 0.5 %. A local clarification is needed.' },
    'f-arc-1': { q: 'How do I change a fuse?', a: 'It is not in the manual.', note: 'The answer should refer more clearly to biomed.', resolution: 'Fuses are changed only by biomed. The answer is correct, the manual has no section on this.' }
  };

  /* tried är samma ord som appen själv skriver när en larmkod har slagits upp (tk.lookedUp i lang/en.js). */
  const reports = {
    'r-vac-1': { what: 'A red lamp came on and the unit stopped suctioning during use.',
      tried: ['Looked up alarm code F5 in Cleamu.', 'Switched off the unit', 'Switched to the backup suction unit', 'Labelled the unit'] },
    'r-aer-1': { what: 'Alarm V-215 returns shortly after the flow sensor has been replaced.',
      tried: ['Looked up alarm code V-215 in Cleamu. It did not solve the problem.', 'Replaced the flow sensor', 'Checked that the sensor is fitted correctly'] },
    'r-vista-3': { what: 'The wall mount for the monitor in room 2 is loose. The monitor stays in place but can be rocked.' },
    'r-aer-2': { what: 'Alarm V-201, OXYGEN SUPPLY LOW, although the oxygen hose is firmly connected. Concerns the wall outlet in room 4.',
      tried: ['Looked up alarm code V-201 in Cleamu.', 'Checked the oxygen hose', 'Called biomed on call', 'Switched to the backup ventilator'],
      comments: { c2: 'Biomed on call is on site. The ventilator has been replaced. The wall outlet in room 4 is being checked together with the facilities team on call.' } },
    'r-vista-1': { what: 'The alarm speaker cannot be heard in the alarm test. The monitor shows T-205.',
      tried: ['Looked up alarm code T-205 in Cleamu.', 'Took the monitor out of use', 'Switched to the backup monitor'],
      comments: { c2: 'Biomed will collect it this afternoon. The backup monitor stays at the ICU for the time being.' } },
    'r-arc-1': { what: 'The footswitch for room 3 sometimes stops working and ERR 45 is shown. The cable looks worn at the connector.',
      tried: ['Looked up alarm code ERR 45 in Cleamu.', 'Disconnected and reconnected the footswitch', 'Using the keys on the handpiece instead'],
      comments: { c2: 'A new footswitch has been ordered from the supplier. Delivery in about a week.' } },
    'r-flow-1': { what: 'Technical fault straight after the self-test.', tried: ['Noted the code', 'Took the pump out of use'],
      comments: { c2: 'The pump has been collected for service. The ward has been given a loan pump.' } },
    'r-flow-2': { what: 'E-24 returns although the container is full and the clamp is open.',
      tried: ['Looked up alarm code E-24 in Cleamu. It did not solve the problem.', 'Checked the clamp above the pump', 'Changed the infusion set'],
      comments: { c2: 'The sensor for upstream pressure has been replaced. The pump has been checked and is back in use.' } },
    'r-vac-2': { what: 'The filter alarm F2 comes even with a new bacterial filter.',
      tried: ['Read in the manual, page 6: "How do I change the bacterial filter?". It did not solve the problem.', 'Replaced the bacterial filter', 'Checked the tubing'],
      comments: { c1: 'The storeroom had delivered the wrong type of filter. The right filter has been ordered.' } },
    'r-cardio-1': { what: 'The printer feeds the paper askew, so the bottom edge of the printout is hard to read.', tried: ['Loaded new paper'],
      comments: { c1: 'The paper feed has been cleaned and adjusted. The test print is straight.' } }
  };
  for (const r of D.reports) reports[r.id].dept = DEPT[r.dept];

  /* ---------- Apparatkörkort ---------- */
  const quotes = (...list) => list.map(citat => ({ citat: [].concat(citat) }));
  const courses = {
    'c-flow300': {
      modules: quotes('WARNING: Use only infusion sets of type DF.',
        ['Check that the pump has been cleaned, that the mains cable is undamaged and that the date on the safety inspection label has not passed.', 'Press ON/OFF for one second.'],
        ['Press an arrow key, enter the new rate and confirm with OK within 10 seconds.', 'A full charge takes 4 hours.'],
        'Press SILENCE ALARM if the sound needs to be silenced.',
        'Disinfect with an alcohol-based surface disinfectant, no more than 70 % ethanol or isopropanol.'),
      questions: [
        { q: 'Which infusion sets may be used with the Flow 300?', options: ['All sets with a Luer lock connection', 'Only infusion sets of type DF', 'Sets of type DF or equivalent sets from other manufacturers', 'Any set if the pump is primed twice'], citat: 'WARNING: Use only infusion sets of type DF.' },
        { q: 'How long do you press ON/OFF to start the pump?', options: ['For one second', 'For five seconds', 'Until the display shows READY', 'Two short presses in a row'], citat: 'Press ON/OFF for one second.' },
        { q: 'What applies when the set is filled using PRIME?', options: ['The roller clamp must be open towards the patient', 'The door must stay open throughout priming', 'The set must not be connected to the patient', 'The pump must be running on battery'], citat: 'The set must not be connected to the patient during priming.' },
        { q: 'How long does a fully charged battery last at 125 ml/h?', options: ['About 4 hours', 'About 12 hours', 'About 45 minutes', 'About 6 hours'], citat: 'A fully charged battery lasts about 6 hours at 125 ml/h.' },
        { q: 'You have pressed SILENCE ALARM but the cause of the alarm remains. What happens?', options: ['The sound returns after 2 minutes', 'The alarm disappears until the pump is restarted', 'The pump switches off after 10 minutes', 'The sound returns only at the next alarm'], citat: 'The sound returns after 2 minutes if the cause remains.' },
        { q: 'How does the pump show an alarm with high priority?', options: ['A yellow flashing lamp while the infusion continues', 'A red lamp and repeated tone, and the infusion is stopped', 'A yellow steady lamp with no sound', 'A green flashing lamp and a short tone'], citat: 'High priority: red lamp and repeated tone. The infusion is stopped.' },
        { q: 'Which disinfectant does the manual specify for the surfaces of the pump?', options: ['A chlorine-based product, also on the display', 'Acetone for stubborn stains', 'An alcohol-based surface disinfectant, no more than 70 % ethanol or isopropanol', 'Any product that is sprayed directly on the pump'], citat: 'Disinfect with an alcohol-based surface disinfectant, no more than 70 % ethanol or isopropanol.' },
        { q: 'How long must the pump dry after cleaning before it is used again?', options: ['It can be used straight after wiping', 'At least 2 minutes with the door closed', 'At least 1 hour in the charging station', 'At least 10 minutes with the door open'], citat: 'Let the pump dry for at least 10 minutes with the door open before it is used again.' }
      ]
    },
    'c-vistam5': {
      questions: [
        { q: 'How do you start the monitor?', options: ['A short press on Power is enough', 'Press and hold Power for 2 seconds', 'Hold Power until the alarm lamp lights green', 'Press Power and Main Menu at the same time'] },
        { q: 'What do you do first at every alarm according to the manual?', options: ['Check the patient', 'Press Alarm Pause', 'Restart the monitor', 'Replace the sensor'] },
        { q: 'What does the manual say about the SpO2 sensor and the blood pressure cuff?', options: ['The sensor should be on the same limb as the cuff', 'The sensor should not be on the same limb as the cuff', 'The cuff should be placed over the sensor', 'The sensor and the cuff share the same connector'] },
        { q: 'What applies to the alarms in Standby?', options: ['The alarms are active as usual', 'Only technical alarms are active', 'The alarms are off', 'The alarms are silenced for 2 minutes at a time'] },
        { q: 'How long does a fully charged battery last?', options: ['About 90 minutes', 'About 5 hours', 'About 12 hours', 'About 3 hours'] },
        { q: 'What may be used to disinfect the monitor?', options: ['70 % isopropyl alcohol or approved quaternary ammonium wipes', 'Acetone', 'Bleach stronger than 0.5 %', 'Any product, if the monitor is immersed in it'] },
        { q: 'In which direction do you wipe the cables when cleaning?', options: ['From the patient end towards the monitor', 'From the monitor end towards the patient end', 'It does not matter', 'The cables are immersed in disinfectant instead'] }
      ]
    },
    'c-vac20': {
      modules: quotes('WARNING: Always use a bacterial filter between the collection canister and the pump.',
        'Perform the function check before every use and after cleaning.',
        'Change the collection canister when the level reaches the 800 ml mark.',
        'F2 FILTER BLOCKED (yellow lamp)',
        'Replace the bacterial filter after every patient and always if it has become damp.'),
      questions: [
        { q: 'When should the function check be performed?', options: ['Once a week', 'Before every use and after cleaning', 'Only when fault code F1 is shown', 'At the service every 12 months'], citat: 'Perform the function check before every use and after cleaning.' },
        { q: 'Which vacuum must the gauge reach in the function check?', options: ['At least 75 kPa within 10 seconds', 'At least 85 kPa within 5 seconds', 'At least 26 kPa within 10 seconds', 'At least 50 kPa within 30 seconds'], citat: 'The gauge must reach at least 75 kPa within 10 seconds.' },
        { q: 'When should the collection canister be changed?', options: ['When the canister is completely full', 'After every hour of use', 'When the level reaches the 800 ml mark', 'When fault code F2 is shown'], citat: 'Change the collection canister when the level reaches the 800 ml mark.' },
        { q: 'What do you do with a bacterial filter that has become damp?', options: ['Dry it and put it back', 'Use it until fault code F2 is shown', 'Blow it clean with compressed air', 'Replace it, a damp filter must never be reused'], citat: 'Replace the bacterial filter. A damp filter must never be reused.' },
        { q: 'What does fault code F3 mean?', options: ['The canister is full and the float has shut off the suction', 'Low vacuum because of a leak', 'The bacterial filter is blocked', 'The motor has overheated'], citat: 'F3 CANISTER FULL (yellow lamp)' },
        { q: 'What do you do at fault code F5, motor fault?', options: ['Restart the unit and continue', 'Switch off the unit immediately, use the backup suction unit and contact biomedical engineering', 'Replace the bacterial filter and perform the function check', 'Connect the charger'], citat: 'Action: Switch off the unit immediately, use the backup suction unit, label the unit and contact biomedical engineering.' },
        { q: 'How long does a fully charged battery last?', options: ['About 6 hours', 'About 10 minutes', 'About 45 minutes', 'About 2 hours'], citat: 'A fully charged battery lasts about 45 minutes.' },
        { q: 'How are reusable canisters cleaned?', options: ['They are wiped with 70 % alcohol', 'They are immersed in disinfectant overnight', 'They are autoclaved at 134 °C', 'They are emptied and run in a washer-disinfector at 90 °C'], citat: 'Empty reusable canisters and run them in a washer-disinfector at 90 °C.' }
      ]
    },
    'c-aer5': {
      modules: quotes('WARNING: A manual resuscitator must always be available at the ventilator.',
        ['Select Pre-use check and follow the instructions on the screen.', 'If any step shows FAILED: see section 5.3 on page 8.'],
        ['Press ON/STANDBY and confirm on the screen.', 'The built-in battery lasts about 90 minutes.'],
        'For all alarms: check the patient first.',
        'Remove the expiratory cassette and run it in a washer-disinfector at 90 °C.',
        'Check tubing and connections and repeat the test once.'),
      questions: [
        { q: 'What must always be available at the ventilator?', options: ['An extra oxygen cylinder', 'A manual resuscitator', 'A spare battery', 'A test lung'], citat: 'WARNING: A manual resuscitator must always be available at the ventilator.' },
        { q: 'When must the pre-use check always be performed?', options: ['After changing the breathing circuit', 'Only when the patient category is changed', 'Once a month', 'Only after service'], citat: 'CAUTION: Always perform the pre-use check after changing the breathing circuit.' },
        { q: 'How long does the pre-use check take?', options: ['About 30 seconds', 'About 10 minutes', 'About 3 minutes', 'About 1 hour'], citat: 'The test takes about 3 minutes and checks leakage, the flow sensor, the oxygen cell and alarms.' },
        { q: 'The test still fails after a new attempt. What do you do?', options: ['Start the ventilation anyway', 'Repeat the test until it passes', 'Change the patient category and continue', 'Do not use the ventilator and contact biomedical engineering'], citat: 'If the test still fails: do not use the ventilator and contact biomedical engineering.' },
        { q: 'What do you do first at all alarms?', options: ['Check the patient', 'Press SILENCE ALARM', 'Put the ventilator in standby', 'Replace the tubing set'], citat: 'For all alarms: check the patient first.' },
        { q: 'What applies in standby?', options: ['Ventilation continues at a low rate', 'No ventilation is given and the alarms are off', 'The alarms are active but silenced', 'Only technical alarms are on'], citat: 'In standby no ventilation is given and the alarms are off.' },
        { q: 'How long does the built-in battery last?', options: ['About 3 hours', 'About 15 minutes', 'About 90 minutes', 'About 45 minutes'], citat: 'The built-in battery lasts about 90 minutes.' },
        { q: 'How is the expiratory cassette cleaned?', options: ['With 70 % ethanol for 60 minutes', 'It is discarded after every patient', 'It is wiped with surface disinfectant', 'In a washer-disinfector at 90 °C'], citat: 'Remove the expiratory cassette and run it in a washer-disinfector at 90 °C.' }
      ]
    },
    'c-arc200': {
      questions: [
        { q: 'Which neutral electrode must be used in monopolar modes?', options: ['Any neutral electrode', 'A split neutral electrode', 'No neutral electrode is needed', 'An electrode that can be moved during the procedure'] },
        { q: 'Which colour must the REM indicator show before the unit is used?', options: ['Green', 'Red', 'Yellow', 'Blue'] },
        { q: 'How long does the self-test take?', options: ['About 60 seconds', 'About 3 minutes', 'About 8 seconds', 'About 20 seconds'] },
        { q: 'What do you do at Err 31, overtemperature?', options: ['Restart the unit straight away', 'Increase the power', 'Replace the footswitch', 'Release activation, clear the ventilation openings and wait about 3 minutes'] },
        { q: 'When may the unit be switched on after cleaning?', options: ['When it has dried completely and flammable disinfectants have evaporated', 'Straight after wiping', 'After 1 minute', 'When the footswitch is connected'] },
        { q: 'What do you do at Err 40, output fault?', options: ['Reset the unit several times', 'Use the backup unit and contact biomedical engineering', 'Increase the power', 'Replace the neutral electrode'] }
      ]
    }
  };
  for (const c of D.courses) courses[c.id].depts = c.depts.map(x => DEPT[x]);

  /* ---------- Statistik och logg ---------- */
  const asked = list => list.map(q => ({ q }));
  const stats = {
    questions: asked(['What does E-23 mean and what do I do?', 'How do I fill the infusion set?', 'How do I clean the pump between patients?', 'What do I do about air in the line?', 'How do I lock the keys?', 'How long does the battery last?',
      'How do I start a new patient?', 'What can I wipe the screen with?', 'What does T-112 mean?', 'Why does the blood pressure alarm for a leak?', 'How do I connect an external screen?',
      'How do I perform the function check?', 'Low vacuum, what do I check?', 'How often is the bacterial filter changed?', 'Where do I order new collection canisters?',
      'Why is the REM indicator red?', 'How do I connect the footswitch?', 'How do I clean the unit after surgery?', 'How do I change a fuse?',
      'How do I perform the pre-use check?', 'What does V-215 mean?', 'How do I calibrate the oxygen cell?', 'How do I clean the expiratory cassette?', 'Which tubing set fits children under 10 kg?']),
    recent: asked(['What does F5 mean?', 'E-23', 'How do I calibrate the oxygen cell?', 'What can I wipe the screen with?', 'What rate should I set?', 'How do I change a fuse?', 'How do I perform the function check?',
      'How do I perform the pre-use check?', 'Can I wipe the screen with bleach?', 'How do I fill the infusion set?', 'T-112', 'Which tubing set fits children under 10 kg?', 'Why is the REM indicator red?',
      'Where do I order new collection canisters?', 'How do I connect an external screen?']),
    audit: ['Fault report created, fault code F5. The unit was taken out of use.', 'Quick card created from Edition B. Waiting for review.', 'Flagged answer handled by a manager.', 'Fault report closed. A loan pump was handed out.',
      'Local tip approved.', 'Quick card approved for printing.', 'New version of the manual: Version 2.1 replaces Version 2.0. The alarm register and quick cards were reset.', 'New version of the manual: Rev D replaces Rev C.']
  };

  (window.LOTSA_DEMO_TEXTS = window.LOTSA_DEMO_TEXTS || {}).en = { devices, manuals, tips, flags, reports, courses, certs, staff, stats };
})();
