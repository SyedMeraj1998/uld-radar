const { buildMlTrainingDataset } = require("./mlDatasetService");

function transpose(matrix) {
  return matrix[0].map((_, columnIndex) => matrix.map((row) => row[columnIndex]));
}

function multiplyMatrices(a, b) {
  return a.map((row) =>
    b[0].map((_, columnIndex) =>
      row.reduce((sum, value, index) => sum + value * b[index][columnIndex], 0)
    )
  );
}

function multiplyMatrixVector(matrix, vector) {
  return matrix.map((row) =>
    row.reduce((sum, value, index) => sum + value * vector[index], 0)
  );
}

function invertMatrix(matrix) {
  const size = matrix.length;

  const augmented = matrix.map((row, rowIndex) => [
    ...row,
    ...Array.from({ length: size }, (_, columnIndex) =>
      rowIndex === columnIndex ? 1 : 0
    ),
  ]);

  for (let i = 0; i < size; i += 1) {
    let pivot = augmented[i][i];

    if (Math.abs(pivot) < 1e-10) {
      let swapRow = i + 1;

      while (swapRow < size && Math.abs(augmented[swapRow][i]) < 1e-10) {
        swapRow += 1;
      }

      if (swapRow === size) {
        throw new Error("Matrix cannot be inverted");
      }

      const temp = augmented[i];
      augmented[i] = augmented[swapRow];
      augmented[swapRow] = temp;

      pivot = augmented[i][i];
    }

    for (let column = 0; column < size * 2; column += 1) {
      augmented[i][column] /= pivot;
    }

    for (let row = 0; row < size; row += 1) {
      if (row === i) continue;

      const factor = augmented[row][i];

      for (let column = 0; column < size * 2; column += 1) {
        augmented[row][column] -= factor * augmented[i][column];
      }
    }
  }

  return augmented.map((row) => row.slice(size));
}

function trainRidgeRegression(featureMatrix, targetVector, lambda = 0.8) {
  const xTranspose = transpose(featureMatrix);
  const xtx = multiplyMatrices(xTranspose, featureMatrix);

  const regularized = xtx.map((row, rowIndex) =>
    row.map((value, columnIndex) => {
      if (rowIndex === columnIndex && rowIndex !== 0) {
        return value + lambda;
      }

      return value;
    })
  );

  const xty = multiplyMatrixVector(xTranspose, targetVector);
  const inverse = invertMatrix(regularized);

  return multiplyMatrixVector(inverse, xty);
}

function predict(features, coefficients) {
  return features.reduce((sum, value, index) => {
    return sum + value * coefficients[index];
  }, 0);
}

function buildFeatureVector(row) {
  return [
    1,
    row.totalULDs,
    row.assigned,
    row.loaded,
    row.inTransit,
    row.empty,
    row.reusable,
    row.criticalBlocked,
    row.warnings,
    row.satelliteTriggered,
    row.airportCurrentULDStock,
    row.airportReusableULDStock,
    row.airportCriticalBlockedULDs,
    row.scheduledDeparturesNext12Hrs,
    row.scheduledArrivalsNext12Hrs,
    row.expectedULDLoadNextTurn,
    row.avgDwell,
    row.avgSignalGap,
    row.avgBattery,
    row.hourOfDay,
    row.dayOfWeek,
    row.month,
    row.isWeekend,
  ];
}

function getForecastRisk(shortage, predictedDemand) {
  if (predictedDemand <= 0) return "Low";

  const ratio = shortage / predictedDemand;

  if (ratio >= 0.65) return "High";
  if (ratio >= 0.3) return "Medium";

  return "Low";
}

function getRecommendation(forecast) {
  if (forecast.forecastRisk === "High") {
    return `High shortage risk at ${forecast.airport} (${forecast.country}). Prioritize reusable ULD recovery and avoid assigning critical ULDs before exception handling.`;
  }

  if (forecast.forecastRisk === "Medium") {
    return `Moderate demand pressure at ${forecast.airport} (${forecast.country}). Monitor reusable supply and prepare backup ULD allocation.`;
  }

  return `ULD supply is stable at ${forecast.airport} (${forecast.country}). Continue monitoring normal operations.`;
}

function calculateModelQuality(actual, predicted) {
  if (!actual.length) {
    return {
      mae: 0,
      accuracyNote: "No training samples available.",
    };
  }

  const totalError = actual.reduce((sum, actualValue, index) => {
    return sum + Math.abs(actualValue - predicted[index]);
  }, 0);

  return {
    mae: Number((totalError / actual.length).toFixed(2)),
    accuracyNote:
      "MAE is calculated on generated airport-level demand labels for thesis demonstration.",
  };
}

function buildAirportDemandForecast(rows) {
  const mlTrainingData = buildMlTrainingDataset(rows);

  if (mlTrainingData.length === 0) {
    return {
      success: true,
      model: {
        type: "Ridge Regression",
        trained: false,
        samples: 0,
        features: [],
        target: "actualNextTurnDemand",
        mae: 0,
        note: "No ML training data available.",
      },
      data: [],
    };
  }

  const featureMatrix = mlTrainingData.map(buildFeatureVector);
  const targetVector = mlTrainingData.map((row) => row.actualNextTurnDemand);

  let coefficients = [];
  let trained = false;

  try {
    coefficients = trainRidgeRegression(featureMatrix, targetVector);
    trained = true;
  } catch (error) {
    console.error("ML training failed. Fallback labels will be used:", error.message);
    trained = false;
  }

  const predictedTargets = mlTrainingData.map((row, index) => {
    if (!trained) return row.actualNextTurnDemand;

    return Math.max(0, predict(featureMatrix[index], coefficients));
  });

  const modelQuality = calculateModelQuality(targetVector, predictedTargets);

  const forecastData = mlTrainingData.map((row, index) => {
    const predictedDemand = Math.round(predictedTargets[index]);

    const safeReusableSupply = row.actualReusableSupply;

    const predictedShortage = Math.max(0, predictedDemand - safeReusableSupply);
    const predictedSurplus = Math.max(0, safeReusableSupply - predictedDemand);

    const forecastRisk = getForecastRisk(predictedShortage, predictedDemand);

    const forecast = {
      airport: row.airport,
      city: row.destinationCity,
      country: row.destinationCountry,
      region: row.airportRegion,

      predictedDemand,
      safeReusableSupply,
      predictedShortage,
      predictedSurplus,
      forecastRisk,

      totalULDs: row.totalULDs,
      assigned: row.assigned,
      loaded: row.loaded,
      inTransit: row.inTransit,
      empty: row.empty,
      reusable: row.reusable,
      criticalBlocked: row.criticalBlocked,
      warnings: row.warnings,
      satelliteTriggered: row.satelliteTriggered,

      scheduledDeparturesNext12Hrs: row.scheduledDeparturesNext12Hrs,
      scheduledArrivalsNext12Hrs: row.scheduledArrivalsNext12Hrs,
      expectedULDLoadNextTurn: row.expectedULDLoadNextTurn,

      actualNextTurnDemand: row.actualNextTurnDemand,
      actualReusableSupply: row.actualReusableSupply,
      actualShortage: row.actualShortage,

      avgDwell: row.avgDwell,
      avgSignalGap: row.avgSignalGap,
      avgBattery: row.avgBattery,

      forecastHorizonHrs: row.forecastHorizonHrs,
    };

    return {
      ...forecast,
      recommendation: getRecommendation(forecast),
    };
  });

  return {
    success: true,
    model: {
      type: "Ridge Regression",
      trained,
      samples: mlTrainingData.length,
      target: "actualNextTurnDemand",
      labelSource: "simulation_generated_from_operational_dataset",
      features: [
        "totalULDs",
        "assigned",
        "loaded",
        "inTransit",
        "empty",
        "reusable",
        "criticalBlocked",
        "warnings",
        "satelliteTriggered",
        "airportCurrentULDStock",
        "airportReusableULDStock",
        "airportCriticalBlockedULDs",
        "scheduledDeparturesNext12Hrs",
        "scheduledArrivalsNext12Hrs",
        "expectedULDLoadNextTurn",
        "avgDwell",
        "avgSignalGap",
        "avgBattery",
        "hourOfDay",
        "dayOfWeek",
        "month",
        "isWeekend",
      ],
      mae: modelQuality.mae,
      accuracyNote: modelQuality.accuracyNote,
      note:
        "This model is trained on generated airport-level demand labels. Production deployment should use real historical demand labels.",
    },
    trainingDataPreview: mlTrainingData.slice(0, 5),
    data: forecastData.sort((a, b) => b.predictedShortage - a.predictedShortage),
  };
}

module.exports = {
  buildAirportDemandForecast,
};