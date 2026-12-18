# Step 2 — Working Principle & Sensor Placement

## Working Principle
The **HC-SR04** ultrasonic sensor emits a 40 kHz acoustic pulse from its `TRIG` pin and measures the time (`duration` in microseconds) it takes for the echo to return to the `ECHO` pin after bouncing off the waste surface.

Using the speed of sound in air ($\approx 340\text{ m/s} = 0.034\text{ cm/}\mu\text{s}$):

$$\text{Distance (cm)} = \frac{\text{duration} \times 0.034}{2}$$

As garbage accumulates inside the bin, the measured distance **decreases**.

## Fill-Level Formula
For a bin of usable depth $D_{\text{max}}$ (e.g., $30\text{ cm}$):

$$\text{Fill Level (\%)} = \text{clamp}\left(100 - \left(\frac{\text{distance}}{D_{\text{max}}} \times 100\right),\; 0,\; 100\right)$$

## Calibration Thresholds (Assuming 30 cm Bin Depth)

| State | Measured Distance | Fill Level (%) | Dashboard Color | Action |
| :--- | :--- | :--- | :--- | :--- |
| **Empty** | $\approx 30\text{ cm}$ | $0\%$ | Green | Normal |
| **Half-Full** | $\approx 15\text{ cm}$ | $50\%$ | Yellow | Monitor |
| **Nearly Full / Full** | $\le 5\text{ cm}$ | $\ge 83.3\%$ ($> 80\%$) | Red | **Trigger Alert & Route Pickup** |

> **Note:** For deeper commercial bins (e.g., 80 cm or 120 cm), update `BIN_DEPTH_CM` in the firmware/config accordingly.

## Sensor Placement & False-Echo Prevention
1. **Mount inside the bin's lid**, facing straight downward toward the center of the bin.
2. **Keep clear of the bin walls:** The HC-SR04 has a ~15° measuring cone. At 30 cm depth, the beam radius is $\approx 30 \times \tan(7.5^\circ) \approx 4\text{ cm}$, so mount it at least 8–10 cm from any side wall.
3. **Add acoustic foam or a protective shroud/collar** around the transducer barrels to absorb stray side-lobes and prevent false echoes from bin walls or lid hinges.
4. **Use median filtering** in firmware (e.g., 5 samples, take median) to reject transient spikes from falling trash or lid movement.
