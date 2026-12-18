% Step 6 — ThingSpeak MATLAB Analysis: Estimate "Time to Full"
% Channel Fields:
%   Field 1: Bin Fill Level (%)
%   Field 2: Temperature (°C)
%   Field 3: Humidity (%)

readChannelID = 123456;          % Replace with your ThingSpeak Channel ID
readAPIKey    = 'YOUR_READ_KEY'; % Leave empty if public channel

% Read the last 20 data points for Field 1 (Fill Level %)
[levelData, timeStamps] = thingSpeakRead(readChannelID, ...
    'Fields', 1, 'NumPoints', 20, 'ReadKey', readAPIKey);

if length(levelData) >= 2
    % Convert timestamps to hours relative to first sample
    tHours = hours(timeStamps - timeStamps(1));

    % Linear regression: level(t) = slope * t + intercept
    coeffs = polyfit(tHours, levelData, 1);
    fillRatePerHour = coeffs(1);
    currentLevel = levelData(end);

    if fillRatePerHour > 0.01
        hoursToFull = max(0, (100 - currentLevel) / fillRatePerHour);
        fprintf('Current Level: %.1f%%\n', currentLevel);
        fprintf('Fill Rate: %.2f %%/hour\n', fillRatePerHour);
        fprintf('Estimated Time to Full: %.1f hours\n', hoursToFull);
    else
        fprintf('Current Level: %.1f%% | Fill rate near zero or decreasing.\n', currentLevel);
    end
else
    fprintf('Insufficient data points to estimate time-to-full.\n');
end
