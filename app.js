// app.js (type="module")

// --- Import Firebase modular SDK desde CDN ---
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  where
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";

// --- Configuració (la teva) ---
const firebaseConfig = {
  apiKey: "AIzaSyBJE941P1PcI0wwoAhwvBUTNN9ZkE0SjDI",
  authDomain: "seguiment-habits.firebaseapp.com",
  projectId: "seguiment-habits",
  storageBucket: "seguiment-habits.firebasestorage.app",
  messagingSenderId: "69633457947",
  appId: "1:69633457947:web:c3edd79adc4c6eec669dbe",
  measurementId: "G-JKR1Q1YR74"
};

// Inicialitzar Firebase i Firestore
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Referències a col·leccions
const habitsRef = collection(db, "habits");
const recordsRef = collection(db, "records"); // documents amb id = `${habitId}_${YYYY-MM-DD}`

// DOM elements
const formHabit = document.getElementById("form-habit");
const inputHabit = document.getElementById("input-habit");
const listaHabits = document.getElementById("lista-habits");
const countCompletedEl = document.getElementById("count-completed");

// utilitat: data d'avui en format YYYY-MM-DD
function todayString() {
  return new Date().toISOString().slice(0, 10);
}
const TODAY = todayString();

// ----------------- Afegir hàbit -----------------
formHabit.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = inputHabit.value.trim();
  if (!name) return;
  try {
    await addDoc(habitsRef, {
      name,
      createdAt: serverTimestamp()
    });
    inputHabit.value = "";
  } catch (err) {
    console.error("Error afegint hàbit:", err);
  }
});

// ----------------- Escoltar hàbits en temps real -----------------
const q = query(habitsRef, orderBy("createdAt", "asc"));
// Mapa local per saber l'ordre i l'element corresponet a cada habit id
const habitElements = new Map();

onSnapshot(q, (snapshot) => {
  listaHabits.innerHTML = "";
  habitElements.clear();

  snapshot.forEach((docHabit) => {
    const habit = docHabit.data();
    const id = docHabit.id;

    const li = document.createElement("li");
    li.className = "habit";
    li.dataset.habitId = id;

    // checkbox per marcar si fet avui
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `chk-${id}`;

    // A més de comprovar l'estat amb getDoc, guardem l'element per actualitzar-lo des del listener de records
    habitElements.set(id, { li, checkbox, name: habit.name || "(sense nom)" });

    checkbox.addEventListener("change", async () => {
      const recordDocId = `${id}_${TODAY}`;
      const recordDocRef = doc(db, "records", recordDocId);
      try {
        if (checkbox.checked) {
          await setDoc(recordDocRef, {
            habitId: id,
            date: TODAY,
            completed: true,
            updatedAt: serverTimestamp()
          });
        } else {
          await deleteDoc(recordDocRef);
        }
      } catch (err) {
        console.error("Error actualitzant registre:", err);
      }
    });

    // nom de l'hàbit
    const span = document.createElement("span");
    span.textContent = habit.name || "(sense nom)";

    // botó esborrar hàbit
    const btnDelete = document.createElement("button");
    btnDelete.className = "small-btn";
    btnDelete.textContent = "Esborrar";
    btnDelete.addEventListener("click", async () => {
      try {
        const habitDocRef = doc(db, "habits", id);
        await deleteDoc(habitDocRef);
      } catch (err) {
        console.error("Error esborrant hàbit:", err);
      }
    });

    li.appendChild(checkbox);
    li.appendChild(span);
    li.appendChild(btnDelete);
    listaHabits.appendChild(li);
  });

  if (snapshot.empty) {
    listaHabits.innerHTML = `<li class="habit"><span>No hi ha hàbits encara. Afegeix-ne un!</span></li>`;
  }

  // Un cop tenim la llista d'hàbits renderitzada, activem el listener de registres
  startRecordsListener();
});

// ----------------- Listener en temps real pels "records" d'avui -----------------
let unsubscribeRecords = null;
function startRecordsListener() {
  // Si ja estava escoltant, cancel·lem per evitar múltiples listeners
  if (unsubscribeRecords) {
    unsubscribeRecords();
    unsubscribeRecords = null;
  }

  const qRecords = query(recordsRef, where("date", "==", TODAY));
  unsubscribeRecords = onSnapshot(qRecords, (snap) => {
    // Primer, netegem tots els checkboxes (per assegurar coherència)
    habitElements.forEach(({ li, checkbox }) => {
      checkbox.checked = false;
      li.classList.remove("completed");
    });

    // Comptador
    let completedCount = 0;

    snap.forEach((docRec) => {
      const rec = docRec.data();
      // esperem que rec.habitId existeixi i que el doc id sigui habitId_TODAY
      const habitId = rec.habitId;
      const entry = habitElements.get(habitId);
      if (entry) {
        entry.checkbox.checked = !!rec.completed;
        if (rec.completed) {
          entry.li.classList.add("completed");
          completedCount++;
        } else {
          entry.li.classList.remove("completed");
        }
      }
    });

    // Actualitzem el comptador visual
    countCompletedEl.textContent = `Hàbits completats avui: ${completedCount}`;
  }, (err) => {
    console.error("Error en listener de records:", err);
  });
}
