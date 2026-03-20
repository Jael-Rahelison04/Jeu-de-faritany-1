import React, { useState, useEffect } from 'react';
import { StyleSheet, View, TouchableOpacity, Text, SafeAreaView, Dimensions, ScrollView } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function App() {
  const [gridSize, setGridSize] = useState(10);
  const [grid, setGrid] = useState(Array(10).fill(null).map(() => Array(10).fill(null)));
  const [currentPlayer, setCurrentPlayer] = useState(1);
  const [scoreBlue, setScoreBlue] = useState(0);
  const [scoreRed, setScoreRed] = useState(0);
  const [capturedLines, setCapturedLines] = useState([]);
  const [capturedAreas, setCapturedAreas] = useState([]);
  const [winner, setWinner] = useState(null);

  const initialSize = 10; 
  const cellSize = Math.min(40, (SCREEN_WIDTH - 60) / (initialSize - 1));
   
  // 4 Directions pour correspondre au dessin papier
  const DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  useEffect(() => {
  const isGridFull = grid.every(row => row.every(cell => cell !== null));
    
    if (isGridFull) {
      if (scoreBlue === scoreRed) {
        // Cas d'égalité : on agrandit
        expandGrid();
      } else {
        // Cas de victoire : on désigne le vainqueur
        const finalWinner = scoreBlue > scoreRed ? 'BLEU' : 'ROUGE';
        setWinner(finalWinner);
      }
    }
  }, [grid, scoreBlue, scoreRed]);

  const expandGrid = () => {
    const additional = 4;
    const newSize = gridSize + additional;
    
    // Création de la nouvelle grille agrandie
    // On copie les anciennes valeurs et on laisse null les nouvelles zones (bas et droite)
    const newGrid = Array(newSize).fill(null).map((_, r) => 
      Array(newSize).fill(null).map((_, c) => {
        if (r < gridSize && c < gridSize) {
          return grid[r][c]; // Conserver l'existant
        }
        return null; // Nouveaux points vides
      })
    );

    setGridSize(newSize);
    setGrid(newGrid);
    // Le jeu continue, on ne reset pas les scores ni le joueur actuel
  };

  const resetGame = () => {
    setGridSize(10);
    setGrid(Array(10).fill(null).map(() => Array(10).fill(null)));
    setScoreBlue(0);
    setScoreRed(0);
    setCapturedLines([]);
    setCurrentPlayer(1);
    setWinner(null);
    setCapturedAreas([]);
  };

  const isPointInPolygon = (point, polygon) => {
    let x = point.c, y = point.r;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      let xi = polygon[i].c, yi = polygon[i].r;
      let xj = polygon[j].c, yj = polygon[j].r;
      let intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const findCycle = (startNode, targetColor, currentGrid) => {
    const queue = [];
    const visited = new Map();

    for (const [dr, dc] of DIRECTIONS) {
      const nr = startNode.r + dr;
      const nc = startNode.c + dc;
      if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
        if (currentGrid[nr][nc] === targetColor) {
           const branchKey = `${nr},${nc}`;
           queue.push({ curr: { r: nr, c: nc }, path: [startNode], branch: branchKey, prev: startNode });
           visited.set(branchKey, { branch: branchKey, path: [startNode] });
        }
      }
    }

    while (queue.length > 0) {
      const { curr, path, branch, prev } = queue.shift();

      for (const [dr, dc] of DIRECTIONS) {
        const nr = curr.r + dr;
        const nc = curr.c + dc;
        
        if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
          if (currentGrid[nr][nc] === targetColor) {
            if (nr === prev.r && nc === prev.c) continue;
            
            if (nr === startNode.r && nc === startNode.c) {
              if (path.length >= 3) {
                return [...path, curr]; 
              }
              continue;
            }

            const nKey = `${nr},${nc}`;

            if (visited.has(nKey)) {
              const visitedInfo = visited.get(nKey);
              
              // Si on touche une case déjà visitée par une AUTRE branche, le cycle court est fermé !
              if (visitedInfo.branch !== branch) {
                const forwardPath = [...path, curr]; // Chemin de la branche A
                const meetingNode = { r: nr, c: nc }; // Point de rencontre
                
                // Reconstruire le chemin inverse de la branche B
                const reversedBackward = [...visitedInfo.path].reverse();
                reversedBackward.pop(); // Enlever le point de départ pour éviter de l'avoir en double
                
                // Assembler le polygone parfait
                return [...forwardPath, meetingNode, ...reversedBackward];
              }
            } else {
              // Continuer l'exploration en ajoutant à la file
              const newPath = [...path, curr];
              visited.set(nKey, { branch, path: newPath });
              queue.push({ curr: { r: nr, c: nc }, path: newPath, branch, prev: curr });
            }
          }
        }
      }
    }
    return null; // Aucun cycle trouvé
  };

  const handlePress = (row, col) => {
    if (grid[row][col]) return;

    const newGrid = grid.map(r => [...r]);
    newGrid[row][col] = currentPlayer;
    const opponent = currentPlayer === 1 ? 2 : 1;

    // Tente de trouver un cycle
    const cycle = findCycle({ r: row, c: col }, currentPlayer, newGrid);

    if (cycle) {
      let capturedPoints = [];
      let containsOpponent = false; // NOUVEAU : On crée un marqueur

      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if ((newGrid[r][c] === opponent || newGrid[r][c] === null) && isPointInPolygon({ r, c }, cycle)) {
            capturedPoints.push({ r, c });
            
            // NOUVEAU : On vérifie si ce point spécifique est un pion adverse
            if (newGrid[r][c] === opponent) {
              containsOpponent = true; 
            }
          }
        }
      }

      // MODIFICATION : La capture ne s'active que s'il y a des points ET au moins un adversaire
      if (capturedPoints.length > 0 && containsOpponent) {
        if (currentPlayer === 1) setScoreBlue(s => s + capturedPoints.length);
        else setScoreRed(s => s + capturedPoints.length);

        capturedPoints.forEach(p => {
          newGrid[p.r][p.c] = currentPlayer === 1 ? 'capturedByBlue' : 'capturedByRed';
        });

        const newSegments = cycle.map((p, i) => {
          const next = cycle[(i + 1) % cycle.length];
          return { x1: p.c, y1: p.r, x2: next.c, y2: next.r, color: currentPlayer === 1 ? 'blue' : 'red' };
        });
        setCapturedLines([...capturedLines, ...newSegments]);

        const newArea = {
          points: cycle,
          color: currentPlayer === 1 ? 'rgba(138, 185, 229, 0.2)' : 'rgba(227, 162, 162, 0.2)'
        };
        setCapturedAreas([...capturedAreas, newArea]);
      }
    }
    
    setGrid(newGrid);
    setCurrentPlayer(opponent);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Jeu de Faritany</Text>
      
      <View style={styles.scoreContainer}>
        <View style={[styles.scoreBox, { borderColor: 'blue', borderBottomWidth: currentPlayer === 1 ? 6 : 2 }]}>
          <Text style={styles.scoreText}>BLEU</Text>
          <Text style={styles.scoreValue}>{scoreBlue}</Text>
        </View>
        <View style={[styles.scoreBox, { borderColor: 'red', borderBottomWidth: currentPlayer === 2 ? 6 : 2 }]}>
          <Text style={styles.scoreText}>ROUGE</Text>
          <Text style={styles.scoreValue}>{scoreRed}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} maximumZoomScale={2} minimumZoomScale={1}>
        <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, paddingRight: 20, paddingBottom: 20 }}>
          <View style={[styles.boardContainer, { width: (gridSize - 1) * cellSize, height: (gridSize - 1) * cellSize }]}>
            {[...Array(gridSize)].map((_, i) => (
              <React.Fragment key={i}>
                <View style={[styles.gridLineH, { top: i * cellSize, width: (gridSize - 1) * cellSize }]} />
                <View style={[styles.gridLineV, { left: i * cellSize, height: (gridSize - 1) * cellSize }]} />
              </React.Fragment>
            ))}

            {/* Affichage des zones remplies */}
            {capturedAreas.map((area, index) => (
              <View key={`area-${index}`} style={StyleSheet.absoluteFill}>
                {grid.map((row, r) => row.map((cell, c) => {
                  if (isPointInPolygon({ r, c }, area.points)) {
                    return (
                      <View
                        key={`fill-${r}-${c}`}
                        style={{
                          position: 'absolute',
                          width: cellSize,
                          height: cellSize,
                          left: c * cellSize,
                          top: r * cellSize,
                          backgroundColor: area.color,
                          zIndex: 2,
                        }}
                      />
                    );
                  }
                  return null;
                }))}
              </View>
            ))}

            {capturedLines.map((line, i) => {
              const dx = (line.x2 - line.x1) * cellSize;
              const dy = (line.y2 - line.y1) * cellSize;
              const length = Math.sqrt(dx * dx + dy * dy);
              const angle = Math.atan2(dy, dx) * 180 / Math.PI;

              return (
                <View key={i} style={{
                  position: 'absolute',
                  width: length,
                  height: 3,
                  backgroundColor: line.color,
                  left: line.x1 * cellSize,
                  top: line.y1 * cellSize,
                  transformOrigin: '0% 50%',
                  transform: [{ rotate: `${angle}deg` }, { translateY: -1.5 }],
                  zIndex: 5,
                }} />
              );
            })}

            {grid.map((row, r) => row.map((cell, c) => (
              <TouchableOpacity 
                key={`${r}-${c}`} 
                style={[styles.dotTouch, { width: cellSize, height: cellSize, left: c * cellSize - (cellSize/2), top: r * cellSize - (cellSize/2) }]} 
                onPress={() => handlePress(r, c)}
              >
                <View style={[
                  styles.dot, 
                  cell === 1 && styles.blueDot, 
                  cell === 2 && styles.redDot, 
                  (cell === 'capturedByBlue' || cell === 'capturedByRed') && styles.capturedDot
                ]} />
              </TouchableOpacity>
            )))}
          </View>
        </ScrollView>
      </ScrollView>

      <TouchableOpacity style={styles.resetButton} onPress={resetGame}>
        <Text style={styles.resetText}>RECOMMENCER</Text>
      </TouchableOpacity>

      {/* Fenêtre Pop-up de fin de partie */}
      {winner && (
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>PARTIE TERMINÉE</Text>
            <Text style={[styles.winnerText, { color: winner === 'BLEU' ? 'blue' : 'red' }]}>
              Le joueur {winner} gagne !
            </Text>
            <Text style={styles.finalScore}>
              Score : {scoreBlue} - {scoreRed}
            </Text>
            <TouchableOpacity style={styles.popupResetButton} onPress={resetGame}>
              <Text style={styles.resetText}>REJOUER</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F5F7FA', // Fond plus doux que le blanc pur
    alignItems: 'center' 
  },
  scrollContainer: { 
    padding: 20 
  },
  title: { 
    fontSize: 28, 
    fontWeight: '800', 
    marginTop: 100, 
    color: '#2D3748', // Gris foncé moderne
    letterSpacing: 0.5 
  },
  scoreContainer: { 
    flexDirection: 'row', 
    marginTop: 20, 
    width: '90%', 
    justifyContent: 'space-between',
    marginBottom: 10
  },
  scoreBox: { 
    borderWidth: 0, // On remplace la bordure complète par une ombre
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderRadius: 16, 
    alignItems: 'center', 
    width: '45%', 
    backgroundColor: '#fff',
    // Ombres pour effet de carte (iOS & Android)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
  },
  scoreText: { 
    fontSize: 12, 
    fontWeight: '700', 
    color: '#718096', 
    marginBottom: 4,
    letterSpacing: 1
  },
  scoreValue: { 
    fontSize: 32, 
    fontWeight: '800',
    color: '#2D3748'
  },
  boardContainer: { 
    position: 'relative',
    marginLeft: 9.5, 
    marginTop: 15, 
    marginBottom: 15,
    // Un léger fond pour délimiter la zone de jeu scrollable
    backgroundColor: 'rgba(255,255,255,0.5)', 
    borderRadius: 8
  },
  gridLineH: { 
    position: 'absolute', 
    height: 1, 
    backgroundColor: '#CBD5E0', // Lignes un peu plus visibles
    zIndex: 1 
  },
  gridLineV: { 
    position: 'absolute', 
    width: 1, 
    backgroundColor: '#CBD5E0', 
    zIndex: 1 
  },
  dotTouch: { 
    position: 'absolute', 
    justifyContent: 'center', 
    alignItems: 'center', 
    zIndex: 10 
  },
  dot: { 
    width: 8, // Point vide légèrement plus grand
    height: 8, 
    borderRadius: 4, 
    backgroundColor: '#E2E8F0', // Gris très clair pour les vides
    borderWidth: 1,
    borderColor: '#CBD5E0'
  },
  blueDot: { 
    backgroundColor: '#3182CE', // Bleu plus vibrant
    width: 16, 
    height: 16, 
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff', // Anneau blanc pour faire ressortir le pion
    zIndex: 20,
    shadowColor: "#3182CE",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 4
  },
  redDot: { 
    backgroundColor: '#E53E3E', // Rouge plus vibrant
    width: 16, 
    height: 16, 
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff',
    zIndex: 20,
    shadowColor: "#E53E3E",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 4
  },
  capturedDot: { 
    backgroundColor: '#A0AEC0', 
    width: 10, 
    height: 10, 
    borderRadius: 5, 
    opacity: 0.6 
  },
  resetButton: { 
    marginBottom: 40, 
    backgroundColor: '#2D3748', 
    paddingVertical: 15, 
    paddingHorizontal: 50, 
    borderRadius: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 6
  },
  resetText: { 
    color: 'white', 
    fontWeight: '700', 
    fontSize: 16,
    letterSpacing: 1 
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(23, 25, 35, 0.85)', // Fond sombre semi-transparent plus élégant
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  popup: {
    backgroundColor: 'white',
    padding: 30,
    borderRadius: 24,
    alignItems: 'center',
    width: '85%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  popupTitle: { 
    fontSize: 22, 
    fontWeight: '800', 
    color: '#2D3748',
    marginBottom: 5,
    textTransform: 'uppercase'
  },
  winnerText: { 
    fontSize: 26, 
    fontWeight: 'bold', 
    marginVertical: 15,
    textAlign: 'center'
  },
  finalScore: { 
    fontSize: 20, 
    color: '#718096', 
    marginBottom: 25,
    fontWeight: '500' 
  },
  popupResetButton: {
    backgroundColor: '#3182CE', // Bouton bleu pour l'action principale
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 25,
    shadowColor: "#3182CE",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5
  },
});