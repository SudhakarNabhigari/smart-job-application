#include <algorithm>
#include <chrono>
#include <cctype>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <functional>
#include <iomanip>
#include <iostream>
#include <list>
#include <limits>
#include <map>
#include <memory>
#include <mutex>
#include <numeric>
#include <optional>
#include <queue>
#include <set>
#include <sstream>
#include <stack>
#include <thread>
#include <unordered_map>
#include <unordered_set>
#include <vector>

using namespace std;
namespace fs = std::filesystem;

static const string BOOKS_FILE = "books.txt";
static const string USERS_FILE = "users.txt";
static const string TRANSACTION_LOG = "transactions.log";
static const string PERFORMANCE_LOG = "performance.log";
static const string BOOKS_BACKUP = "books_backup.txt";
static const string USERS_BACKUP = "users_backup.txt";

string trim(const string& value) {
    size_t start = value.find_first_not_of(" \t\r\n");
    if (start == string::npos) {
        return "";
    }
    size_t end = value.find_last_not_of(" \t\r\n");
    return value.substr(start, end - start + 1);
}

string toLowerCase(string value) {
    transform(value.begin(), value.end(), value.begin(), [](unsigned char c) { return static_cast<char>(tolower(c)); });
    return value;
}

vector<string> split(const string& text, char delimiter) {
    vector<string> parts;
    string item;
    stringstream ss(text);
    while (getline(ss, item, delimiter)) {
        parts.push_back(item);
    }
    return parts;
}

string join(const vector<string>& items, char delimiter) {
    stringstream ss;
    for (size_t i = 0; i < items.size(); ++i) {
        if (i > 0) {
            ss << delimiter;
        }
        ss << items[i];
    }
    return ss.str();
}

string currentDateTime() {
    time_t now = time(nullptr);
    tm localTime{};
#ifdef _WIN32
    localtime_s(&localTime, &now);
#else
    localTime = *localtime(&now);
#endif
    stringstream ss;
    ss << put_time(&localTime, "%Y-%m-%d %H:%M:%S");
    return ss.str();
}

int levenshteinDistance(const string& a, const string& b) {
    vector<int> prev(b.size() + 1), curr(b.size() + 1);
    iota(prev.begin(), prev.end(), 0);
    for (size_t i = 1; i <= a.size(); ++i) {
        curr[0] = static_cast<int>(i);
        for (size_t j = 1; j <= b.size(); ++j) {
            int cost = (a[i - 1] == b[j - 1]) ? 0 : 1;
            curr[j] = min({prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost});
        }
        swap(prev, curr);
    }
    return prev[b.size()];
}

enum class Role { Admin, User };

string roleToString(Role role) {
    return role == Role::Admin ? "Admin" : "User";
}

optional<Role> parseRole(const string& text) {
    string lowered = toLowerCase(trim(text));
    if (lowered == "admin") {
        return Role::Admin;
    }
    if (lowered == "user") {
        return Role::User;
    }
    return nullopt;
}

struct User {
    int id{};
    string name;
    Role role{Role::User};
};

struct Book {
    int id{};
    string name;
    string author;
    bool availability{true};
    int issueCount{0};
    int quantity{0};
    vector<string> tags;
    string issueDate;
    string returnDate;
};

struct BorrowRecord {
    int bookId{};
    string bookName;
    string issueDate;
    string expectedReturnDate;
};

struct Operation {
    string type;
    function<void()> undoAction;
};

class Trie {
    struct Node {
        unordered_map<char, unique_ptr<Node>> children;
        set<int> bookIds;
    };

    unique_ptr<Node> root = make_unique<Node>();

    void collectIds(const Node* node, set<int>& result) const {
        if (!node) {
            return;
        }
        result.insert(node->bookIds.begin(), node->bookIds.end());
        for (const auto& [_, child] : node->children) {
            collectIds(child.get(), result);
        }
    }

public:
    void clear() {
        root = make_unique<Node>();
    }

    void insert(const string& word, int bookId) {
        string normalized = toLowerCase(word);
        Node* current = root.get();
        for (char ch : normalized) {
            if (!current->children.count(ch)) {
                current->children[ch] = make_unique<Node>();
            }
            current = current->children[ch].get();
            current->bookIds.insert(bookId);
        }
    }

    vector<int> searchPrefix(const string& prefix) const {
        string normalized = toLowerCase(prefix);
        const Node* current = root.get();
        for (char ch : normalized) {
            auto it = current->children.find(ch);
            if (it == current->children.end()) {
                return {};
            }
            current = it->second.get();
        }
        set<int> ids;
        collectIds(current, ids);
        return vector<int>(ids.begin(), ids.end());
    }
};

class LRUCache {
    size_t capacity;
    list<int> order;
    unordered_map<int, list<int>::iterator> positions;

public:
    explicit LRUCache(size_t cap = 5) : capacity(cap) {}

    void refer(int bookId) {
        if (positions.count(bookId)) {
            order.erase(positions[bookId]);
        } else if (order.size() == capacity) {
            int leastRecent = order.back();
            order.pop_back();
            positions.erase(leastRecent);
        }
        order.push_front(bookId);
        positions[bookId] = order.begin();
    }

    vector<int> getRecent() const {
        return vector<int>(order.begin(), order.end());
    }
};

class PerformanceLogger {
    string operationName;
    chrono::high_resolution_clock::time_point started;

public:
    explicit PerformanceLogger(string name) : operationName(std::move(name)), started(chrono::high_resolution_clock::now()) {}

    ~PerformanceLogger() {
        auto ended = chrono::high_resolution_clock::now();
        long long elapsedMs = chrono::duration_cast<chrono::milliseconds>(ended - started).count();
        ofstream out(PERFORMANCE_LOG, ios::app);
        out << currentDateTime() << " | " << operationName << " | " << elapsedMs << " ms\n";
        cout << "\n[Performance] " << operationName << " took " << elapsedMs << " ms.\n";
    }
};

class LibrarySystem {
    vector<Book> books;
    vector<User> users;
    unordered_map<int, vector<BorrowRecord>> activeBorrowings;
    unordered_map<int, stack<string>> userHistory;
    unordered_map<int, LRUCache> recentViews;
    unordered_map<int, queue<int>> waitlists;
    unordered_map<int, unordered_set<int>> waitlistMembers;
    stack<Operation> undoStack;
    Trie titleTrie;
    mutex dataMutex;

    static bool compareById(const Book& a, const Book& b) {
        return a.id < b.id;
    }

    void sortBooks() {
        sort(books.begin(), books.end(), compareById);
    }

    void rebuildTrie() {
        titleTrie.clear();
        for (const auto& book : books) {
            titleTrie.insert(book.name, book.id);
            for (const auto& tag : book.tags) {
                titleTrie.insert(tag, book.id);
            }
        }
    }

    void logTransaction(const string& entry) {
        ofstream out(TRANSACTION_LOG, ios::app);
        out << currentDateTime() << " | " << entry << '\n';
    }

    Book* getBookByIdInternal(int id) {
        auto it = lower_bound(books.begin(), books.end(), Book{id}, compareById);
        if (it != books.end() && it->id == id) {
            return &(*it);
        }
        return nullptr;
    }

    const Book* getBookByIdInternal(int id) const {
        auto it = lower_bound(books.begin(), books.end(), Book{id}, compareById);
        if (it != books.end() && it->id == id) {
            return &(*it);
        }
        return nullptr;
    }

    bool saveUsers() {
        ofstream out(USERS_FILE);
        if (!out) {
            return false;
        }
        for (const auto& user : users) {
            out << user.id << '|' << user.name << '|' << roleToString(user.role) << '\n';
        }
        return true;
    }

    bool saveBooks() {
        ofstream out(BOOKS_FILE);
        if (!out) {
            return false;
        }
        for (const auto& book : books) {
            out << book.id << '|'
                << book.name << '|'
                << book.author << '|'
                << book.availability << '|'
                << book.issueCount << '|'
                << book.quantity << '|'
                << join(book.tags, ',') << '|'
                << book.issueDate << '|'
                << book.returnDate << '\n';
        }
        return true;
    }

    void ensureDefaultUsers() {
        ifstream in(USERS_FILE);
        if (!in.good()) {
            users = {
                {1001, "Alice Admin", Role::Admin},
                {1002, "Arjun Admin", Role::Admin},
                {2001, "Uma User", Role::User},
                {2002, "Ravi User", Role::User},
                {2003, "Neha User", Role::User}
            };
            saveUsers();
        }
    }

    void seedBooksIfNeeded() {
        ifstream in(BOOKS_FILE);
        if (!in.good()) {
            books = {
                {101, "Data Structures in Practice", "S. Narayan", true, 7, 3, {"dsa", "algorithms", "education"}, "", ""},
                {102, "Modern C++ Systems", "R. Khanna", true, 9, 2, {"cpp", "systems", "programming"}, "", ""},
                {103, "Designing Search Engines", "M. Iyer", true, 4, 1, {"search", "trie", "indexing"}, "", ""},
                {104, "Concurrent Programming Essentials", "P. Verma", true, 6, 2, {"threads", "mutex", "systems"}, "", ""},
                {105, "Machine Learning Basics", "K. Shah", true, 5, 2, {"ml", "ai", "beginner"}, "", ""}
            };
            saveBooks();
        }
    }

    void displayBook(const Book& book) const {
        cout << "ID: " << book.id
             << " | Name: " << book.name
             << " | Author: " << book.author
             << " | Available: " << (book.availability ? "Yes" : "No")
             << " | Quantity: " << book.quantity
             << " | Issue Count: " << book.issueCount
             << " | Tags: " << join(book.tags, ',') << '\n';
    }

    bool hasAdminAccess(const User& user) const {
        return user.role == Role::Admin;
    }

    bool hasUserAccess(const User& user) const {
        return user.role == Role::User || user.role == Role::Admin;
    }

    void pushUndo(const string& type, function<void()> action) {
        undoStack.push(Operation{type, std::move(action)});
    }

    void updateAvailability(Book& book) {
        book.availability = book.quantity > 0;
    }

    void notifyWaitlist(int bookId, const string& bookName) {
        auto& q = waitlists[bookId];
        if (!q.empty()) {
            int userId = q.front();
            q.pop();
            waitlistMembers[bookId].erase(userId);
            cout << "Notification: Book \"" << bookName << "\" is now available for User ID " << userId << ".\n";
            logTransaction("Notification sent to user " + to_string(userId) + " for book " + to_string(bookId));
        }
    }

    vector<Book> collectPopularBooks(size_t limit = 5) const {
        priority_queue<pair<int, int>> heap;
        for (const auto& book : books) {
            heap.push({book.issueCount, book.id});
        }
        vector<Book> result;
        while (!heap.empty() && result.size() < limit) {
            int id = heap.top().second;
            heap.pop();
            const Book* book = getBookByIdInternal(id);
            if (book) {
                result.push_back(*book);
            }
        }
        return result;
    }

    vector<Book> fuzzyMatches(const string& query, size_t limit = 5) const {
        vector<pair<int, Book>> scored;
        string lowered = toLowerCase(query);
        for (const auto& book : books) {
            int titleScore = levenshteinDistance(lowered, toLowerCase(book.name));
            int authorScore = levenshteinDistance(lowered, toLowerCase(book.author));
            scored.push_back({min(titleScore, authorScore), book});
        }
        sort(scored.begin(), scored.end(), [](const auto& a, const auto& b) {
            if (a.first != b.first) {
                return a.first < b.first;
            }
            return a.second.issueCount > b.second.issueCount;
        });
        vector<Book> result;
        for (size_t i = 0; i < scored.size() && result.size() < limit; ++i) {
            result.push_back(scored[i].second);
        }
        return result;
    }

    vector<Book> tagRecommendations(int userId) const {
        unordered_map<string, int> tagFrequency;
        auto historyIt = userHistory.find(userId);
        if (historyIt != userHistory.end()) {
            stack<string> historyCopy = historyIt->second;
            while (!historyCopy.empty()) {
                string entry = historyCopy.top();
                historyCopy.pop();
                for (const auto& book : books) {
                    if (entry.find(book.name) != string::npos) {
                        for (const auto& tag : book.tags) {
                            tagFrequency[tag]++;
                        }
                    }
                }
            }
        }

        vector<pair<int, Book>> scored;
        for (const auto& book : books) {
            int score = book.issueCount;
            for (const auto& tag : book.tags) {
                score += tagFrequency[tag] * 2;
            }
            scored.push_back({score, book});
        }
        sort(scored.begin(), scored.end(), [](const auto& a, const auto& b) {
            if (a.first != b.first) {
                return a.first > b.first;
            }
            return a.second.name < b.second.name;
        });

        vector<Book> result;
        for (const auto& [_, book] : scored) {
            result.push_back(book);
            if (result.size() == 5) {
                break;
            }
        }
        return result;
    }

public:
    LibrarySystem() {
        ensureDefaultUsers();
        loadUsers();
        seedBooksIfNeeded();
        loadBooks();
        sortBooks();
        rebuildTrie();
    }

    void loadUsers() {
        users.clear();
        ifstream in(USERS_FILE);
        string line;
        while (getline(in, line)) {
            auto parts = split(line, '|');
            if (parts.size() < 3) {
                continue;
            }
            auto role = parseRole(parts[2]);
            if (!role) {
                continue;
            }
            users.push_back({stoi(parts[0]), parts[1], *role});
        }
    }

    void loadBooks() {
        books.clear();
        ifstream in(BOOKS_FILE);
        string line;
        while (getline(in, line)) {
            auto parts = split(line, '|');
            if (parts.size() < 9) {
                continue;
            }
            Book book;
            book.id = stoi(parts[0]);
            book.name = parts[1];
            book.author = parts[2];
            book.availability = (parts[3] == "1");
            book.issueCount = stoi(parts[4]);
            book.quantity = stoi(parts[5]);
            book.tags = trim(parts[6]).empty() ? vector<string>{} : split(parts[6], ',');
            book.issueDate = parts[7];
            book.returnDate = parts[8];
            books.push_back(book);
        }
        sortBooks();
        rebuildTrie();
    }

    optional<User> login() {
        PerformanceLogger timer("Login");
        int userId;
        string roleInput;
        cout << "\nEnter User ID: ";
        cin >> userId;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        cout << "Enter Role (Admin/User): ";
        getline(cin, roleInput);
        auto requestedRole = parseRole(roleInput);
        if (!requestedRole) {
            cout << "Invalid role.\n";
            return nullopt;
        }

        for (const auto& user : users) {
            if (user.id == userId && user.role == *requestedRole) {
                cout << "Welcome, " << user.name << " (" << roleToString(user.role) << ")\n";
                return user;
            }
        }
        cout << "Login failed. ID and role do not match.\n";
        return nullopt;
    }

    void addBook(const User& user) {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can add books.\n";
            return;
        }
        PerformanceLogger timer("Add Book");
        lock_guard<mutex> lock(dataMutex);

        Book book;
        string tagsLine;
        cout << "Enter Book ID: ";
        cin >> book.id;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        if (getBookByIdInternal(book.id)) {
            cout << "Duplicate ID detected. Book not added.\n";
            return;
        }
        cout << "Enter Book Name: ";
        getline(cin, book.name);
        cout << "Enter Author: ";
        getline(cin, book.author);
        cout << "Enter Quantity: ";
        cin >> book.quantity;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        cout << "Enter Tags (comma separated): ";
        getline(cin, tagsLine);
        book.tags = trim(tagsLine).empty() ? vector<string>{} : split(tagsLine, ',');
        book.issueCount = 0;
        updateAvailability(book);
        books.push_back(book);
        sortBooks();
        rebuildTrie();
        saveBooks();
        logTransaction("Admin " + to_string(user.id) + " added book " + to_string(book.id));
        pushUndo("Add Book", [this, id = book.id]() {
            books.erase(remove_if(books.begin(), books.end(), [id](const Book& b) { return b.id == id; }), books.end());
            rebuildTrie();
            saveBooks();
        });
        cout << "Book added successfully.\n";
    }

    void deleteBook(const User& user) {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can delete books.\n";
            return;
        }
        PerformanceLogger timer("Delete Book");
        lock_guard<mutex> lock(dataMutex);
        int id;
        cout << "Enter Book ID to delete: ";
        cin >> id;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        auto* book = getBookByIdInternal(id);
        if (!book) {
            cout << "Book not found.\n";
            return;
        }
        Book snapshot = *book;
        books.erase(remove_if(books.begin(), books.end(), [id](const Book& b) { return b.id == id; }), books.end());
        rebuildTrie();
        saveBooks();
        logTransaction("Admin " + to_string(user.id) + " deleted book " + to_string(id));
        pushUndo("Delete Book", [this, snapshot]() {
            books.push_back(snapshot);
            sortBooks();
            rebuildTrie();
            saveBooks();
        });
        cout << "Book deleted successfully.\n";
    }

    void updateBook(const User& user) {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can update books.\n";
            return;
        }
        PerformanceLogger timer("Update Book");
        lock_guard<mutex> lock(dataMutex);
        int id;
        cout << "Enter Book ID to update: ";
        cin >> id;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        auto* book = getBookByIdInternal(id);
        if (!book) {
            cout << "Book not found.\n";
            return;
        }

        Book before = *book;
        string input;
        cout << "Enter new name (" << book->name << "): ";
        getline(cin, input);
        if (!trim(input).empty()) {
            book->name = input;
        }
        cout << "Enter new author (" << book->author << "): ";
        getline(cin, input);
        if (!trim(input).empty()) {
            book->author = input;
        }
        cout << "Enter new quantity (" << book->quantity << "): ";
        getline(cin, input);
        if (!trim(input).empty()) {
            book->quantity = stoi(input);
        }
        cout << "Enter new tags comma separated (" << join(book->tags, ',') << "): ";
        getline(cin, input);
        if (!trim(input).empty()) {
            book->tags = split(input, ',');
        }
        updateAvailability(*book);
        sortBooks();
        rebuildTrie();
        saveBooks();
        logTransaction("Admin " + to_string(user.id) + " updated book " + to_string(id));
        pushUndo("Update Book", [this, before]() {
            auto* target = getBookByIdInternal(before.id);
            if (!target) {
                return;
            }
            *target = before;
            sortBooks();
            rebuildTrie();
            saveBooks();
        });
        cout << "Book updated successfully.\n";
    }

    void viewAllBooks(const User& user) const {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can view all books.\n";
            return;
        }
        PerformanceLogger timer("View All Books");
        cout << "\n----- Library Books -----\n";
        for (const auto& book : books) {
            displayBook(book);
        }
    }

    void showStatistics(const User& user) const {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can view statistics.\n";
            return;
        }
        PerformanceLogger timer("Statistics");
        int totalBooks = static_cast<int>(books.size());
        int unavailableTitles = 0;
        int availableCopies = 0;
        for (const auto& book : books) {
            availableCopies += book.quantity;
            if (!book.availability) {
                unavailableTitles++;
            }
        }
        cout << "\n----- Statistics Dashboard -----\n";
        cout << "Unique Titles: " << totalBooks << '\n';
        cout << "Available Copies Across Library: " << availableCopies << '\n';
        cout << "Titles Currently Unavailable: " << unavailableTitles << '\n';
        cout << "Top Borrowed Books:\n";
        for (const auto& book : collectPopularBooks()) {
            cout << "  - " << book.name << " (Borrowed " << book.issueCount << " times)\n";
        }
    }

    void backupData(const User& user) {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can backup data.\n";
            return;
        }
        PerformanceLogger timer("Backup");
        try {
            fs::copy_file(BOOKS_FILE, BOOKS_BACKUP, fs::copy_options::overwrite_existing);
            fs::copy_file(USERS_FILE, USERS_BACKUP, fs::copy_options::overwrite_existing);
            logTransaction("Admin " + to_string(user.id) + " created backup");
            cout << "Backup completed successfully.\n";
        } catch (const exception& ex) {
            cout << "Backup failed: " << ex.what() << '\n';
        }
    }

    void restoreData(const User& user) {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can restore data.\n";
            return;
        }
        PerformanceLogger timer("Restore");
        try {
            fs::copy_file(BOOKS_BACKUP, BOOKS_FILE, fs::copy_options::overwrite_existing);
            fs::copy_file(USERS_BACKUP, USERS_FILE, fs::copy_options::overwrite_existing);
            loadUsers();
            loadBooks();
            logTransaction("Admin " + to_string(user.id) + " restored backup");
            cout << "Restore completed successfully.\n";
        } catch (const exception& ex) {
            cout << "Restore failed: " << ex.what() << '\n';
        }
    }

    void searchBooks(const User& user) {
        if (!hasUserAccess(user)) {
            cout << "Access denied.\n";
            return;
        }
        PerformanceLogger timer("Search Books");
        cout << "\nSearch Options:\n";
        cout << "1. Prefix Search (Trie)\n";
        cout << "2. Author Filter\n";
        cout << "3. Tag Filter\n";
        cout << "4. Availability Filter\n";
        cout << "5. Fuzzy Search\n";
        cout << "Choose option: ";
        int option;
        cin >> option;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');

        vector<Book> results;
        if (option == 1) {
            string prefix;
            cout << "Enter title/tag prefix: ";
            getline(cin, prefix);
            auto ids = titleTrie.searchPrefix(prefix);
            for (int id : ids) {
                const Book* book = getBookByIdInternal(id);
                if (book) {
                    results.push_back(*book);
                }
            }
        } else if (option == 2) {
            string author;
            cout << "Enter author name: ";
            getline(cin, author);
            string lowered = toLowerCase(author);
            for (const auto& book : books) {
                if (toLowerCase(book.author).find(lowered) != string::npos) {
                    results.push_back(book);
                }
            }
        } else if (option == 3) {
            string tag;
            cout << "Enter tag: ";
            getline(cin, tag);
            string lowered = toLowerCase(tag);
            for (const auto& book : books) {
                for (const auto& candidate : book.tags) {
                    if (toLowerCase(candidate).find(lowered) != string::npos) {
                        results.push_back(book);
                        break;
                    }
                }
            }
        } else if (option == 4) {
            string value;
            cout << "Enter availability filter (available/unavailable/all): ";
            getline(cin, value);
            string lowered = toLowerCase(value);
            for (const auto& book : books) {
                if (lowered == "available" && book.availability) {
                    results.push_back(book);
                } else if (lowered == "unavailable" && !book.availability) {
                    results.push_back(book);
                } else if (lowered == "all") {
                    results.push_back(book);
                }
            }
        } else if (option == 5) {
            string query;
            cout << "Enter approximate title/author: ";
            getline(cin, query);
            results = fuzzyMatches(query);
        } else {
            cout << "Invalid search option.\n";
            return;
        }

        if (results.empty()) {
            cout << "No books found.\n";
            return;
        }

        cout << "\nSearch Results:\n";
        for (const auto& book : results) {
            displayBook(book);
            recentViews[user.id].refer(book.id);
        }
    }

    void issueBook(const User& user, bool interactiveWaitlist = true) {
        if (!hasUserAccess(user)) {
            cout << "Access denied.\n";
            return;
        }
        PerformanceLogger timer("Issue Book");
        lock_guard<mutex> lock(dataMutex);

        if (activeBorrowings[user.id].size() >= 3) {
            cout << "Borrow limit reached. A user can issue at most 3 books.\n";
            return;
        }

        int bookId;
        cout << "Enter Book ID to issue: ";
        cin >> bookId;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        Book* book = getBookByIdInternal(bookId);
        if (!book) {
            cout << "Book not found.\n";
            return;
        }

        if (book->quantity <= 0) {
            cout << "Book unavailable right now.\n";
            if (interactiveWaitlist) {
                string choice;
                cout << "Join waitlist? (yes/no): ";
                getline(cin, choice);
                if (toLowerCase(choice) == "yes" && !waitlistMembers[bookId].count(user.id)) {
                    waitlists[bookId].push(user.id);
                    waitlistMembers[bookId].insert(user.id);
                    logTransaction("User " + to_string(user.id) + " joined waitlist for book " + to_string(bookId));
                    cout << "Added to waitlist.\n";
                }
            }
            return;
        }

        book->quantity--;
        book->issueCount++;
        book->issueDate = currentDateTime();
        book->returnDate = "Within 14 days";
        updateAvailability(*book);
        activeBorrowings[user.id].push_back({book->id, book->name, book->issueDate, book->returnDate});
        userHistory[user.id].push("Issued: " + book->name + " on " + book->issueDate);
        recentViews[user.id].refer(book->id);
        saveBooks();
        logTransaction("User " + to_string(user.id) + " issued book " + to_string(bookId));
        pushUndo("Issue Book", [this, userId = user.id, bookId]() {
            Book* target = getBookByIdInternal(bookId);
            if (!target) {
                return;
            }
            target->quantity++;
            if (target->issueCount > 0) {
                target->issueCount--;
            }
            updateAvailability(*target);
            auto& records = activeBorrowings[userId];
            records.erase(remove_if(records.begin(), records.end(), [bookId](const BorrowRecord& record) {
                return record.bookId == bookId;
            }), records.end());
            saveBooks();
        });
        cout << "Book issued successfully.\n";
    }

    void returnBook(const User& user) {
        if (!hasUserAccess(user)) {
            cout << "Access denied.\n";
            return;
        }
        PerformanceLogger timer("Return Book");
        lock_guard<mutex> lock(dataMutex);

        int bookId;
        cout << "Enter Book ID to return: ";
        cin >> bookId;
        cin.ignore(numeric_limits<streamsize>::max(), '\n');

        auto& records = activeBorrowings[user.id];
        auto recordIt = find_if(records.begin(), records.end(), [bookId](const BorrowRecord& record) {
            return record.bookId == bookId;
        });
        if (recordIt == records.end()) {
            cout << "This user has not issued that book.\n";
            return;
        }

        Book* book = getBookByIdInternal(bookId);
        if (!book) {
            cout << "Book record missing.\n";
            return;
        }

        BorrowRecord returned = *recordIt;
        records.erase(recordIt);
        book->quantity++;
        book->returnDate = currentDateTime();
        updateAvailability(*book);
        userHistory[user.id].push("Returned: " + book->name + " on " + book->returnDate);
        saveBooks();
        notifyWaitlist(bookId, book->name);
        logTransaction("User " + to_string(user.id) + " returned book " + to_string(bookId));
        pushUndo("Return Book", [this, userId = user.id, returned]() {
            Book* target = getBookByIdInternal(returned.bookId);
            if (!target) {
                return;
            }
            if (target->quantity > 0) {
                target->quantity--;
            }
            updateAvailability(*target);
            activeBorrowings[userId].push_back(returned);
            saveBooks();
        });
        cout << "Book returned successfully.\n";
    }

    void viewHistory(const User& user) const {
        if (!hasUserAccess(user)) {
            cout << "Access denied.\n";
            return;
        }
        PerformanceLogger timer("View History");
        auto it = userHistory.find(user.id);
        if (it == userHistory.end() || it->second.empty()) {
            cout << "No history available.\n";
            return;
        }
        stack<string> history = it->second;
        cout << "\n----- History (Latest First) -----\n";
        while (!history.empty()) {
            cout << history.top() << '\n';
            history.pop();
        }
    }

    void showRecommendations(const User& user) const {
        if (!hasUserAccess(user)) {
            cout << "Access denied.\n";
            return;
        }
        PerformanceLogger timer("Recommendations");
        cout << "\n----- Recommended Books -----\n";
        for (const auto& book : tagRecommendations(user.id)) {
            displayBook(book);
        }
        auto recentIt = recentViews.find(user.id);
        if (recentIt != recentViews.end()) {
            cout << "\nRecently Viewed (LRU Cache):\n";
            for (int bookId : recentIt->second.getRecent()) {
                const Book* book = getBookByIdInternal(bookId);
                if (book) {
                    cout << "  - " << book->name << '\n';
                }
            }
        }
    }

    void showTopPicks(const User& user) const {
        if (!hasUserAccess(user)) {
            cout << "Access denied.\n";
            return;
        }
        PerformanceLogger timer("Top Picks");
        cout << "\n----- Top Borrowed Books -----\n";
        for (const auto& book : collectPopularBooks()) {
            displayBook(book);
        }
    }

    void undoLastOperation(const User& user) {
        if (!hasUserAccess(user)) {
            cout << "Access denied.\n";
            return;
        }
        PerformanceLogger timer("Undo");
        lock_guard<mutex> lock(dataMutex);
        if (undoStack.empty()) {
            cout << "Nothing to undo.\n";
            return;
        }
        Operation operation = undoStack.top();
        undoStack.pop();
        operation.undoAction();
        logTransaction("Undo performed by user " + to_string(user.id) + " for operation " + operation.type);
        cout << "Undid last operation: " << operation.type << '\n';
    }

    void simulateConcurrentUsers(const User& user) {
        if (!hasAdminAccess(user)) {
            cout << "Access denied. Only Admin can run concurrency simulation.\n";
            return;
        }
        PerformanceLogger timer("Concurrency Simulation");
        cout << "Running thread-safe issue/return simulation...\n";

        auto workerIssue = [this](int userId, int bookId) {
            lock_guard<mutex> lock(dataMutex);
            Book* book = getBookByIdInternal(bookId);
            if (!book || book->quantity <= 0 || activeBorrowings[userId].size() >= 3) {
                return;
            }
            book->quantity--;
            book->issueCount++;
            updateAvailability(*book);
            activeBorrowings[userId].push_back({bookId, book->name, currentDateTime(), "Simulated"});
        };

        auto workerReturn = [this](int userId, int bookId) {
            lock_guard<mutex> lock(dataMutex);
            auto& records = activeBorrowings[userId];
            auto recordIt = find_if(records.begin(), records.end(), [bookId](const BorrowRecord& record) {
                return record.bookId == bookId;
            });
            Book* book = getBookByIdInternal(bookId);
            if (!book || recordIt == records.end()) {
                return;
            }
            records.erase(recordIt);
            book->quantity++;
            updateAvailability(*book);
        };

        vector<thread> threads;
        threads.emplace_back(workerIssue, 2001, 101);
        threads.emplace_back(workerIssue, 2002, 101);
        threads.emplace_back(workerIssue, 2003, 102);
        threads.emplace_back(workerReturn, 2001, 101);
        for (auto& threadObject : threads) {
            threadObject.join();
        }
        saveBooks();
        logTransaction("Admin " + to_string(user.id) + " ran concurrency simulation");
        cout << "Simulation completed safely using mutex-protected operations.\n";
    }

    void showMenu(const User& user) {
        cout << "\n========== Smart Library Management System ==========\n";
        if (user.role == Role::Admin) {
            cout << "1. Add Book\n2. Delete Book\n3. Update Book\n4. View All Books\n5. Statistics\n";
            cout << "6. Backup Data\n7. Restore Data\n8. Search Book\n9. Issue Book\n10. Return Book\n";
            cout << "11. View History\n12. Recommendations\n13. Top Picks\n14. Undo Last Operation\n";
            cout << "15. Simulate Concurrent Users\n0. Logout\n";
        } else {
            cout << "7. Search Book\n8. Issue Book\n9. Return Book\n10. View History\n";
            cout << "11. Recommendations\n12. Top Picks\n13. Undo Last Operation\n0. Logout\n";
        }
    }

    void run() {
        while (true) {
            cout << "\n===== Login =====\n";
            auto session = login();
            if (!session) {
                continue;
            }
            User currentUser = *session;
            bool running = true;
            while (running) {
                showMenu(currentUser);
                cout << "Enter choice: ";
                int choice;
                cin >> choice;
                cin.ignore(numeric_limits<streamsize>::max(), '\n');

                switch (choice) {
                    case 1: addBook(currentUser); break;
                    case 2: deleteBook(currentUser); break;
                    case 3: updateBook(currentUser); break;
                    case 4: viewAllBooks(currentUser); break;
                    case 5: showStatistics(currentUser); break;
                    case 6: backupData(currentUser); break;
                    case 7: if (currentUser.role == Role::Admin) restoreData(currentUser); else searchBooks(currentUser); break;
                    case 8: if (currentUser.role == Role::Admin) searchBooks(currentUser); else issueBook(currentUser); break;
                    case 9: if (currentUser.role == Role::Admin) issueBook(currentUser); else returnBook(currentUser); break;
                    case 10: if (currentUser.role == Role::Admin) returnBook(currentUser); else viewHistory(currentUser); break;
                    case 11: if (currentUser.role == Role::Admin) viewHistory(currentUser); else showRecommendations(currentUser); break;
                    case 12: if (currentUser.role == Role::Admin) showRecommendations(currentUser); else showTopPicks(currentUser); break;
                    case 13: if (currentUser.role == Role::Admin) showTopPicks(currentUser); else undoLastOperation(currentUser); break;
                    case 14: if (currentUser.role == Role::Admin) undoLastOperation(currentUser); else cout << "Invalid choice for User role.\n"; break;
                    case 15: if (currentUser.role == Role::Admin) simulateConcurrentUsers(currentUser); else cout << "Invalid choice for User role.\n"; break;
                    case 0: running = false; cout << "Logging out...\n"; break;
                    default: cout << "Invalid choice.\n";
                }
            }
        }
    }
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    cout << "Smart Library Management System Initializing...\n";
    cout << "Default Admin IDs: 1001, 1002 | Default User IDs: 2001, 2002, 2003\n";
    LibrarySystem system;
    system.run();
    return 0;
}
